const express = require('express');
const cors = require('cors');
const app = express();
const port = process.env.PORT || 3000;
require('dotenv').config();
const { MongoClient, ServerApiVersion } = require('mongodb');

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.jfvit07.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    // Connect to MongoDB
    await client.connect();

    // Get the "donation" collection from "replate" database
    const donationCollection = client.db("replate").collection("donations");

    // ✅ GET all donations
app.get('/donations/filtered', async (req, res) => {
  try {
    const { category, search, sort } = req.query;
    let query = {};
    
    // Category filter
    if (category && category !== 'all') {
      query.category = { $regex: new RegExp(category, 'i') };
    }
    
    // Search filter
    if (search && search.trim()) {
      query.$or = [
        { title: { $regex: new RegExp(search.trim(), 'i') } },
        { description: { $regex: new RegExp(search.trim(), 'i') } }
      ];
    }
    
    // Sort options
    let sortOption = {};
    if (sort && sort !== 'none') {
      switch (sort) {
  case 'quantity-asc':
    sortOption = { quantity_kg: 1 };
    break;
  case 'quantity-desc':
    sortOption = { quantity_kg: -1 };
    break;
  case 'time-asc':
    sortOption = { pickup_time: 1 };
    break;
  case 'time-desc':
    sortOption = { pickup_time: -1 };
    break;
  default:
    sortOption = { _id: -1 };
}

    } else {
      // Default sort when no sort is specified
      sortOption = { _id: -1 };
    }
    
    console.log('Query:', query);
    console.log('Sort option:', sortOption);
    
    const result = await donationCollection.find(query).sort(sortOption).toArray();
    
    console.log(`Found ${result.length} donations`);
    
    res.send(result);
  } catch (err) {
    console.error('Error in /donations/filtered:', err);
    res.status(500).send({ error: 'Failed to fetch donations', details: err.message });
  }
});

// Additional endpoint to get all donations (for useLoaderData if needed)
app.get('/donations', async (req, res) => {
  try {
    const result = await donationCollection.find({}).sort({ _id: -1 }).toArray();
    res.send(result);
  } catch (err) {
    console.error('Error in /donations:', err);
    res.status(500).send({ error: 'Failed to fetch donations', details: err.message });
  }
});

    console.log("Connected to MongoDB and ready for API requests");
  } catch (err) {
    console.error('MongoDB connection error:', err);
  }
}
run().catch(console.dir);

// Basic test route
app.get('/', (req, res) => {
  res.send('Hello World!');
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
