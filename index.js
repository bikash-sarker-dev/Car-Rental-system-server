require("dotenv").config();
const express = require("express");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const cors = require("cors");
const app = express();

const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.yvlp9.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect();
    await client.db("admin").command({ ping: 1 });
    const carCollection = client.db("carRentalDb").collection("car");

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
    app.get("/car", async (req, res) => {
      const email = req.query.email;
      let query = {};
      if (email) {
        query = { "author.email": email };
      }
      console.log(query);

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
    app.patch("/update/:id", async (req, res) => {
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

    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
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
