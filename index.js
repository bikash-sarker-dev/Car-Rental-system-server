require("dotenv").config();
const express = require("express");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const app = express();

const port = process.env.PORT || 5000;

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "https://cars-rental-systems.netlify.app",
    ],
    credentials: true,
    optionalSuccessStatus: 200,
  })
);
app.use(express.json());
app.use(cookieParser());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.yvlp9.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

const apiVerifyToken = (req, res, next) => {
  const token = req.cookies?.token;
  const email = req.query.email;
  console.log(token);

  if (!token) {
    return res.status(401).send({ message: "unauthorized access" });
  }
  jwt.verify(token, process.env.ACCESS_TOKEN_KEY, (err, decoded) => {
    if (err) {
      return res.status(401).send({ message: "unauthorized access" });
    }
    req.user = decoded;
  });

  next();
};

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    // await client.connect();
    // await client.db("admin").command({ ping: 1 });

    const carCollection = client.db("carRentalDb").collection("car");
    const bookingCollection = client.db("carRentalDb").collection("booking");

    // jwt login
    app.post("/jwt", async (req, res) => {
      const email = req.body;

      const token = jwt.sign(email, process.env.ACCESS_TOKEN_KEY, {
        expiresIn: "12h",
      });

      res
        .cookie("token", token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
        })
        .send({ success: true });
    });
    // logout
    app.post("/logout", async (req, res) => {
      res
        .clearCookie("token", {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
        })
        .send({ success: true });
    });

    // car post
    app.post("/car", async (req, res) => {
      const data = req.body;
      const result = await carCollection.insertOne(data);
      res.send(result);
    });

    // resent post data
    app.get("/recent-car", async (req, res) => {
      const result = await carCollection
        .find()
        .sort({ $natural: 1 })
        .limit(6)
        .toArray();
      res.send(result);
    });

    // all post data
    app.get("/car", apiVerifyToken, async (req, res) => {
      const email = req.query.email;
      console.log(email);

      const verifyTokenEmail = req.user?.email;
      if (verifyTokenEmail !== email) {
        return res
          .status(401)
          .send({ message: "you are Unauthorized Access !" });
      }

      let query = {};
      if (email) {
        query = { "author.email": email };
      }

      const result = await carCollection.find(query).toArray();
      res.send(result);
    });

    // all searching data
    app.get("/search", async (req, res) => {
      const search = req.query.search;
      let query = {
        carModel: {
          $regex: search,
          $options: "i",
        },
      };

      const result = await carCollection.find(query).toArray();
      res.send(result);
    });

    // single post data
    app.get("/car-details/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await carCollection.findOne(query);
      res.send(result);
    });

    // update single data
    app.get("/update/:id", async (req, res) => {
      const id = req.params.id;
      if (id) {
        const query = { _id: new ObjectId(id) };
        const result = await carCollection.findOne(query);
        res.send(result);
      }
    });
    // update single data
    app.put("/update/:id", async (req, res) => {
      const id = req.params.id;
      let newData = req.body;
      console.log(newData, id);
      const query = { _id: new ObjectId(id) };
      const upDate = {
        $set: {
          ...newData,
        },
      };

      const result = await carCollection.updateOne(query, upDate);
      res.send(result);
    });

    // delete option
    app.delete("/delete/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await carCollection.deleteOne(query);
      res.send(result);
    });

    // booking relate every work
    app.post("/car-booking", apiVerifyToken, async (req, res) => {
      const booking = req.body;
      const email = booking.adminEmail;
      // verifyToken my booking

      const verifyTokenEmail = req.user?.email;
      if (verifyTokenEmail !== email) {
        return res
          .status(401)
          .send({ message: "you are Unauthorized Access !" });
      }

      const result = await bookingCollection.insertOne(booking);

      const id = booking.carId;
      const query = { _id: new ObjectId(id) };
      const carFind = await carCollection.findOne(query);

      // let newBookingCount = 0;
      // if (carFind.bookingCount) {
      //   newBookingCount = carFind.bookingCount + 1;
      // } else {
      //   newBookingCount = 1;
      // }

      // update
      const filter = { _id: new ObjectId(id) };
      const upData = {
        $inc: {
          bookingCount: 1,
        },
      };

      const upDataResult = await carCollection.updateOne(filter, upData);

      res.send(result);
    });

    // my booking data get and show
    app.get("/car-booking", apiVerifyToken, async (req, res) => {
      const email = req.query.email;
      const verifyTokenEmail = req.user?.email;
      if (verifyTokenEmail !== email) {
        return res
          .status(401)
          .send({ message: "you are Unauthorized Access !" });
      }
      const query = { adminEmail: email };
      const result = await bookingCollection.find(query).toArray();
      res.send(result);
    });

    // booking status change or mortify
    app.patch("/car-booking/:id", async (req, res) => {
      const id = req.params.id;
      let data = req.body;
      const query = { _id: new ObjectId(id) };
      const updatePatchData = {
        $set: {
          bookingStatus: data.status,
        },
      };
      const result = await bookingCollection.updateOne(query, updatePatchData);
      res.send(result);
    });

    // booking Date change or mortify
    app.patch("/booking-date/:id", async (req, res) => {
      const id = req.params.id;
      let data = req.body;
      console.log(data);
      const query = { _id: new ObjectId(id) };
      const updatePatchData = {
        $set: {
          bookingStartDate: data.startDate,
          bookingEndDate: data.endDate,
        },
      };
      const result = await bookingCollection.updateOne(query, updatePatchData);
      res.send(result);
    });

    // console.log(
    //   "Pinged your deployment. You successfully connected to MongoDB!"
    // );
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.get("/", async (req, res) => {
  res.send("the car rental system backend server open.");
});

app.listen(port, () => {
  console.log("the server running port:", port);
});
