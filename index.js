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

app.get('/donations/featured', async (req, res) => {
  try {
    const result = await donationCollection.find({})
      .sort({ _id: -1 })
      .limit(6)
      .toArray();
    res.send(result);
  } catch (err) {
    res.status(500).send({ error: 'Failed to fetch featured donations' });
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



/////////
const { ObjectId } = require('mongodb');

app.get('/donations/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const result = await donationCollection.findOne({ _id: new ObjectId(id) });
    if (!result) {
      return res.status(404).send({ error: 'Donation not found' });
    }
    res.send(result);
  } catch (err) {
    console.error('Error in GET /donations/:id:', err);
    res.status(500).send({ error: 'Failed to fetch donation', details: err.message });
  }
});

const favoritesCollection = client.db("replate").collection("favorites");

app.post('/favorites', async (req, res) => {
  try {
    const { userId, donationId } = req.body;
    const exists = await favoritesCollection.findOne({ userId, donationId });
    if (exists) return res.status(409).send({ message: 'Already in favorites' });

    const result = await favoritesCollection.insertOne({ userId, donationId });
    res.send(result);
  } catch (err) {
    console.error('Error in POST /favorites:', err);
    res.status(500).send({ error: 'Failed to add favorite', details: err.message });
  }
});

app.delete('/favorites/:userId/:donationId', async (req, res) => {
  try {
    const { userId, donationId } = req.params;
    const result = await favoritesCollection.deleteOne({ userId, donationId });
    res.send(result);
  } catch (err) {
    console.error('Error in DELETE /favorites:', err);
    res.status(500).send({ error: 'Failed to remove favorite', details: err.message });
  }
});


app.post('/donations/:id/request', async (req, res) => {
  try {
    const { requesterId, pickupTime, requesterName } = req.body;
    const donationId = req.params.id;

    // First, check if donation is still available
    const donation = await donationCollection.findOne({ 
      _id: new ObjectId(donationId), 
      status: 'Available' 
    });

    if (!donation) {
      return res.status(400).send({ message: 'Donation not available' });
    }

    // Create request record
    const request = {
      donationId,
      requesterId,
      requesterName,
      pickupTime,
      status: 'Pending', // Pending, Approved, Rejected
      createdAt: new Date()
    };

    // Insert request
    const requestResult = await requestsCollection.insertOne(request);

    // Update donation status (but keep original data)
    const updateResult = await donationCollection.updateOne(
      { _id: new ObjectId(donationId) },
      {
        $set: {
          status: 'Requested',
          requestCount: (donation.requestCount || 0) + 1,
          lastRequestAt: new Date()
        }
      }
    );

    res.send({ 
      message: 'Request submitted successfully', 
      requestId: requestResult.insertedId,
      updateResult 
    });
  } catch (err) {
    console.error('Error in POST /donations/:id/request:', err);
    res.status(500).send({ error: 'Failed to submit request', details: err.message });
  }
});

const reviewsCollection = client.db("replate").collection("reviews");

app.post('/donations/:id/reviews', async (req, res) => {
  try {
    const { userId, userName, rating, comment } = req.body; // Add userName here
    const donationId = req.params.id;

    const review = {
      userId,
      userName, // Store the user name
      donationId,
      rating,
      comment,
      createdAt: new Date()
    };

    const result = await reviewsCollection.insertOne(review);
    res.send(result);
  } catch (err) {
    console.error('Error in POST /donations/:id/reviews:', err);
    res.status(500).send({ error: 'Failed to submit review', details: err.message });
  }
});


app.get('/donations/:id/reviews', async (req, res) => {
  try {
    const donationId = req.params.id;
    const reviews = await reviewsCollection
      .find({ donationId })
      .sort({ createdAt: -1 })
      .toArray();

    res.send(reviews);
  } catch (err) {
    console.error('Error fetching reviews:', err);
    res.status(500).send({ error: 'Failed to fetch reviews', details: err.message });
  }
});







//////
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
