const express = require('express');
const cors = require('cors');
const app = express();
const port = process.env.PORT || 3000;
require('dotenv').config();
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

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

    // Get collections from "replate" database
    const donationCollection = client.db("replate").collection("donations");
    const favoritesCollection = client.db("replate").collection("favorites");
    const reviewsCollection = client.db("replate").collection("reviews");
    const requestsCollection = client.db("replate").collection("requests"); // ADDED THIS
    const roleRequestsCollection = client.db("replate").collection("charityRoleRequests");
    const transactionsCollection = client.db("replate").collection("transactions");

    // ✅ GET all donations with filters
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

    // Additional endpoint to get all donations
    app.get('/donations', async (req, res) => {
      try {
        const result = await donationCollection.find({}).sort({ _id: -1 }).toArray();
        res.send(result);
      } catch (err) {
        console.error('Error in /donations:', err);
        res.status(500).send({ error: 'Failed to fetch donations', details: err.message });
      }
    });

    // Get single donation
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

    // Favorites endpoints


// Add to favorites
app.post('/favorites', async (req, res) => {
  try {
    const { userId, donationId } = req.body;
    
    // Validate required fields
    if (!userId || !donationId) {
      return res.status(400).send({ error: 'userId and donationId are required' });
    }

    const exists = await favoritesCollection.findOne({ userId, donationId });
    if (exists) {
      return res.status(409).send({ message: 'Already in favorites' });
    }

    const result = await favoritesCollection.insertOne({ 
      userId, 
      donationId,
      createdAt: new Date() // Optional: add timestamp
    });
    
    res.status(201).send(result);
  } catch (err) {
    console.error('Error in POST /favorites:', err);
    res.status(500).send({ error: 'Failed to add favorite', details: err.message });
  }
});

// Get all favorites for a user
app.get('/favorites/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    if (!userId) {
      return res.status(400).send({ error: 'userId is required' });
    }

    const favorites = await favoritesCollection.find({ userId }).toArray();
    res.send(favorites);
  } catch (err) {
    console.error('Error in GET /favorites:', err);
    res.status(500).send({ error: 'Failed to get favorites', details: err.message });
  }
});

// Remove from favorites
app.delete('/favorites/:userId/:donationId', async (req, res) => {
  try {
    const { userId, donationId } = req.params;
    
    if (!userId || !donationId) {
      return res.status(400).send({ error: 'userId and donationId are required' });
    }

    const result = await favoritesCollection.deleteOne({ userId, donationId });
    
    if (result.deletedCount === 0) {
      return res.status(404).send({ message: 'Favorite not found' });
    }
    
    res.send({ message: 'Favorite removed successfully', result });
  } catch (err) {
    console.error('Error in DELETE /favorites:', err);
    res.status(500).send({ error: 'Failed to remove favorite', details: err.message });
  }
});

    // FIXED: Request donation endpoint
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

    // Get all requests for a donation
    app.get('/donations/:id/requests', async (req, res) => {
      try {
        const donationId = req.params.id;
        const requests = await requestsCollection
          .find({ donationId })
          .sort({ createdAt: -1 })
          .toArray();
        res.send(requests);
      } catch (err) {
        res.status(500).send({ error: 'Failed to fetch requests' });
      }
    });

    // Approve/reject a request
    app.patch('/requests/:requestId', async (req, res) => {
      try {
        const { requestId } = req.params;
        const { status } = req.body; // 'Approved' or 'Rejected'
        
        const result = await requestsCollection.updateOne(
          { _id: new ObjectId(requestId) },
          { $set: { status, updatedAt: new Date() } }
        );
        
        res.send(result);
      } catch (err) {
        res.status(500).send({ error: 'Failed to update request' });
      }
    });

    // Reviews endpoints
    app.post('/donations/:id/reviews', async (req, res) => {
      try {
        const { userId, userName, rating, comment } = req.body;
        const donationId = req.params.id;

        const review = {
          userId,
          userName,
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

    // Charity role request endpoints
    app.get('/charity-role/check', async (req, res) => {
      try {
        const email = req.query.email;
        if (!email) return res.status(400).send({ error: 'Email is required' });

        const request = await roleRequestsCollection.findOne({
          email,
          status: { $in: ['Pending', 'Approved'] },
        });

        if (request) {
          return res.send({ status: request.status });
        }

        res.send({ status: 'None' });
      } catch (err) {
        console.error('Error in /charity-role/check:', err);
        res.status(500).send({ error: 'Failed to check role request' });
      }
    });

    // Stripe payment
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// POST /create-payment-intent
app.post('/create-payment-intent', async (req, res) => {
  const { amount } = req.body;

  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'usd',
      payment_method_types: ['card'],
    });

    res.send({ clientSecret: paymentIntent.client_secret });
  } catch (error) {
    console.error('Stripe error:', error.message);
    res.status(500).send({ error: error.message });
  }
});


    app.post('/charity-role/success', async (req, res) => {
      try {
        const { sessionId, organizationName, mission } = req.body;
        if (!sessionId || !organizationName || !mission) {
          return res.status(400).send({ error: 'Missing required fields' });
        }

        const session = await stripe.checkout.sessions.retrieve(sessionId);
        const email = session.customer_email;
        const amount = session.amount_total;

        // Save role request
        const roleRequest = {
          email,
          organizationName,
          mission,
          transactionId: session.payment_intent,
          status: 'Pending',
          createdAt: new Date()
        };

        await roleRequestsCollection.insertOne(roleRequest);

        // Save transaction log
        const transaction = {
          email,
          transactionId: session.payment_intent,
          amount,
          date: new Date(),
          purpose: 'Charity Role Request'
        };

        await transactionsCollection.insertOne(transaction);

        res.send({ success: true, message: 'Request submitted' });
      } catch (err) {
        console.error('Error in /charity-role/success:', err);
        res.status(500).send({ error: 'Failed to submit role request' });
      }
    });

    ///
    app.get('/my-reviews/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const reviews = await reviewsCollection
      .find({ userId })
      .sort({ createdAt: -1 })
      .toArray();

    // Optionally populate donation details
    const donationIds = reviews.map(r => new ObjectId(r.donationId));
    const donations = await donationCollection
      .find({ _id: { $in: donationIds } })
      .toArray();

    const donationMap = {};
    donations.forEach(d => {
      donationMap[d._id.toString()] = {
        title: d.title,
        restaurant: d.restaurant
      };
    });

    const enrichedReviews = reviews.map(r => ({
      ...r,
      donationTitle: donationMap[r.donationId]?.title || 'Untitled Donation',
      restaurant: donationMap[r.donationId]?.restaurant || 'Unknown'
    }));

    res.send(enrichedReviews);
  } catch (err) {
    console.error('Error fetching user reviews:', err);
    res.status(500).send({ error: 'Failed to fetch user reviews' });
  }
});


app.delete('/reviews/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await reviewsCollection.deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount === 0) {
      return res.status(404).send({ message: 'Review not found' });
    }
    res.send({ message: 'Review deleted' });
  } catch (err) {
    console.error('Error deleting review:', err);
    res.status(500).send({ error: 'Failed to delete review' });
  }
});

    ///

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