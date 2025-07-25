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
    // await client.connect();

    // Get collections from "replate" database
    const donationCollection = client.db("replate").collection("donations");
    const favoritesCollection = client.db("replate").collection("favorites");
    const reviewsCollection = client.db("replate").collection("reviews");
    const requestsCollection = client.db("replate").collection("requests"); 
    const roleRequestsCollection = client.db("replate").collection("charityRoleRequests");
    const transactionsCollection = client.db("replate").collection("transactions");
    const usersCollection = client.db("replate").collection("users");
    const pendingDonationCollection = client.db("replate").collection("pendingDonations");
    const charityRequestsCollection = client.db("replate").collection("charityRequests");


    // ✅ GET all donations with filters


// POST /donations → from admin verification
app.post('/donations', async (req, res) => {
  try {
    const verifiedDonation = req.body;

    // Optional: Clean unwanted fields
    delete verifiedDonation._id;
    verifiedDonation.status = "Verified";
    verifiedDonation.verifiedAt = new Date();

    const result = await donationCollection.insertOne(verifiedDonation);
    res.status(201).send({ insertedId: result.insertedId });
  } catch (err) {
    console.error("Error in POST /donations:", err);
    res.status(500).send({ error: "Failed to add verified donation", details: err.message });
  }
});

// DELETE /pending-donations/:id
app.delete('/pending-donations/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pendingDonationCollection.deleteOne({ _id: new ObjectId(id) });
    res.send(result);
  } catch (err) {
    res.status(500).send({ error: 'Failed to delete pending donation', details: err.message });
  }
});

// GET verified donations
app.get('/verified-donations', async (req, res) => {
  try {
    const donations = await donationCollection
      .find({ status: 'Verified' })
      .toArray();
    res.send(donations);
  } catch (err) {
    res.status(500).send({ error: 'Failed to fetch verified donations' });
  }
});

// PATCH to feature a donation
app.patch('/donations/:id/feature', async (req, res) => {
  const { id } = req.params;
  const { isFeatured } = req.body;

  try {
    const result = await donationCollection.updateOne(
      {
        _id: new ObjectId(id),
        $or: [{ isFeatured: false }, { isFeatured: { $exists: false } }]
      },
      { $set: { isFeatured } }
    );

    console.log('Feature update result:', result);
    res.send(result);
  } catch (err) {
    console.error('Error in feature update:', err);
    res.status(500).send({ error: 'Failed to feature donation', details: err.message });
  }
});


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
    const {
      requesterId,
      pickupTime,
      
      requesterName,
      charityEmail,
      charityName,
      requestDescription
    } = req.body;
    
    const donationId = req.params.id;

    // Check if donation is available
    const donation = await donationCollection.findOne({
      _id: new ObjectId(donationId),
      status: 'Available'
    });

    if (!donation) {
      return res.status(400).send({ message: 'Donation not available' });
    }

    // Prevent duplicate request
    const existing = await requestsCollection.findOne({ donationId, charityEmail });
    if (existing) {
      return res.status(409).send({ message: 'You have already requested this donation' });
    }

    // Add request document
    const request = {
      donationId,
      donationTitle: donation.title || 'Untitled Donation',
      donationType: donation.food_type || donation.type || 'Unknown',
      donationQuantity: donation.quantity_kg || donation.quantity || 'N/A',
      restaurant: donation.restaurant || donation.restaurant_name || 'Unknown',
      restaurantEmail: donation.restaurant_email || donation.restaurantEmail || 'N/A',
      foodType: donation.foodType || 'Unknown',
      requesterId,
      image: donation.image,
      requesterName,
      charityEmail,
      charityName: donation.charityName || 'Unknown',
      requestDescription,
      pickupTime,
      status: 'Pending',
      createdAt: new Date()
    };

    const requestResult = await requestsCollection.insertOne(request);

    // ✅ Update donation status to 'Requested'
    await donationCollection.updateOne(
      { _id: new ObjectId(donationId) },
      { $set: { status: 'Requested', charity: charityName } }
    );

    res.send({
      message: 'Request submitted successfully',
      requestId: requestResult.insertedId
    });

  } catch (err) {
    console.error('Error in POST /donations/:id/request:', err);
    res.status(500).send({ error: 'Failed to submit request', details: err.message });
  }
});





app.get('/donation-requests', async (req, res) => {
  try {
    const { charityEmail, status } = req.query;
    const filter = { charityEmail };
    if (status) filter.status = status;

    const requests = await requestsCollection.find(filter).sort({ createdAt: -1 }).toArray();
    res.send(requests);
  } catch (err) {
    res.status(500).send({ error: 'Failed to fetch donation requests' });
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
    const { paymentIntentId, organizationName, mission } = req.body;
    console.log('Processing charity role success:', { paymentIntentId, organizationName, mission });

    if (!paymentIntentId || !organizationName || !mission) {
      console.error('Missing required fields:', { paymentIntentId, organizationName, mission });
      return res.status(400).send({ error: 'Missing required fields' });
    }

    // Retrieve payment intent from Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    console.log('PaymentIntent retrieved:', paymentIntent.id);

    // Try multiple ways to get the email
    let email = null;
    
    // Method 1: From charges billing details
    if (paymentIntent?.charges?.data?.[0]?.billing_details?.email) {
      email = paymentIntent.charges.data[0].billing_details.email;
      console.log('Email from billing details:', email);
    }
    
    // Method 2: From payment method (if available)
    if (!email && paymentIntent?.payment_method) {
      try {
        const paymentMethod = await stripe.paymentMethods.retrieve(paymentIntent.payment_method);
        email = paymentMethod?.billing_details?.email;
        console.log('Email from payment method:', email);
      } catch (pmError) {
        console.log('Could not retrieve payment method:', pmError.message);
      }
    }

    const amount = paymentIntent.amount;
    console.log('Payment amount:', amount);

    if (!email) {
      console.error('No email found in payment intent');
      return res.status(400).send({ error: 'Email not found from Stripe' });
    }

    // Save charity role request
    const roleRequest = {
      email,
      organizationName,
      mission,
      transactionId: paymentIntentId,
      status: 'Pending',
      createdAt: new Date()
    };

    console.log('Saving role request:', roleRequest);
    const roleResult = await roleRequestsCollection.insertOne(roleRequest);
    console.log('Role request saved with ID:', roleResult.insertedId);

    // Save transaction log
    const transaction = {
      email,
      transactionId: paymentIntentId,
      amount,
      date: new Date(),
      purpose: 'Charity Role Request'
    };

    console.log('Saving transaction:', transaction);
    const txResult = await transactionsCollection.insertOne(transaction);
    console.log('Transaction saved with ID:', txResult.insertedId);

    res.send({ 
      success: true, 
      message: 'Charity role request submitted',
      roleRequestId: roleResult.insertedId,
      transactionId: txResult.insertedId
    });
  } catch (err) {
    console.error('Error in /charity-role/success:', err);
    res.status(500).send({ error: 'Failed to submit charity role request', details: err.message });
  }
});

// GET all charity role requests
app.get('/role-requests', async (req, res) => {
  try {
    const requests = await roleRequestsCollection.find().toArray();
    res.send(requests);
  } catch (err) {
    console.error('Error fetching role requests:', err);
    res.status(500).send({ error: 'Failed to fetch role requests' });
  }
});
;

app.patch('/role-requests/:id', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  try {
    const result = await roleRequestsCollection.updateOne(  
      { _id: new ObjectId(id) },
      { $set: { status } }
    );

    res.send(result);
  } catch (err) {
    console.error('Failed to update role request:', err);
    res.status(500).send({ error: 'Failed to update role request', details: err.message });
  }
});

//
// Get all requests for admin dashboard
app.get('/charity-requests', async (req, res) => {
  try {
    const allRequests = await requestsCollection.find().sort({ createdAt: -1 }).toArray();
    res.send(allRequests);
  } catch (err) {
    console.error('Failed to fetch all requests:', err);
    res.status(500).send({ error: 'Failed to fetch requests' });
  }
});


app.delete('/charity-requests/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const request = await requestsCollection.findOne({ _id: new ObjectId(id) });
    if (!request) return res.status(404).send({ error: 'Request not found' });

    await requestsCollection.deleteOne({ _id: new ObjectId(id) });

    // Optional: update donation status back to "Available"
    await donationCollection.updateOne(
      { _id: new ObjectId(request.donationId) },
      { $set: { status: 'Available' }, $unset: { charity: "" } }
    );

    res.send({ message: 'Request deleted successfully' });
  } catch (err) {
    console.error('Error deleting request:', err);
    res.status(500).send({ error: 'Failed to delete request' });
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

// Get charity role request transactions for a user
app.get('/charity-role/transactions/:email', async (req, res) => {
  try {
    const email = req.params.email;
    console.log('Fetching transactions for email:', email);

    // Get all role requests by user
    const roleRequests = await roleRequestsCollection
      .find({ email })
      .sort({ createdAt: -1 })
      .toArray();

    console.log('Found role requests:', roleRequests.length);

    // Get all transactions for charity role
    const transactions = await transactionsCollection
      .find({ email, purpose: 'Charity Role Request' })
      .toArray();

    console.log('Found transactions:', transactions.length);

    // Join both by transactionId
    const result = roleRequests.map(request => {
      const tx = transactions.find(t => t.transactionId === request.transactionId);
      console.log(`Request ${request.transactionId}: found transaction = ${!!tx}`);
      
      return {
        transactionId: request.transactionId,
        amount: tx?.amount || 0,
        date: tx?.date || request.createdAt,
        status: request.status,
        organizationName: request.organizationName, // Add this for debugging
        mission: request.mission // Add this for debugging
      };
    });

    console.log('Returning result:', result);
    res.send(result);
  } catch (err) {
    console.error('Error in GET /charity-role/transactions:', err);
    res.status(500).send({ error: 'Failed to fetch charity role transactions' });
  }
});

// For Admin or authorized Charity to view all requests
app.get('/charity-role/transactions', async (req, res) => {
  try {
    console.log("Fetching all charity role transactions");

    const roleRequests = await roleRequestsCollection
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    const transactionIds = roleRequests.map(r => r.transactionId);

    const transactions = await transactionsCollection
      .find({ transactionId: { $in: transactionIds }, purpose: 'Charity Role Request' })
      .toArray();

    const result = roleRequests.map(request => {
      const tx = transactions.find(t => t.transactionId === request.transactionId);
      return {
        transactionId: request.transactionId,
        email: request.email,
        amount: tx?.amount || 0,
        date: tx?.date || request.createdAt,
        status: request.status,
        organizationName: request.organizationName,
        mission: request.mission
      };
    });

    console.log('Returning total results:', result.length);
    res.send(result);
  } catch (err) {
    console.error('Error in GET /charity-role/transactions (all):', err);
    res.status(500).send({ error: 'Failed to fetch all charity role transactions' });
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

app.get('/debug/charity-data/:email', async (req, res) => {
  try {
    const email = req.params.email;
    
    const roleRequests = await roleRequestsCollection.find({ email }).toArray();
    const transactions = await transactionsCollection.find({ email }).toArray();
    
    res.send({
      email,
      roleRequests,
      transactions,
      summary: {
        totalRoleRequests: roleRequests.length,
        totalTransactions: transactions.length,
        charityTransactions: transactions.filter(t => t.purpose === 'Charity Role Request').length
      }
    });
  } catch (err) {
    res.status(500).send({ error: err.message });
  }
});

    




///
app.put('/users/:email', async (req, res) => {
  const email = req.params.email;
  const userData = req.body;

  const result = await usersCollection.updateOne(
    { email },
    { $set: userData },
    { upsert: true }
  );

  res.send(result);
});

app.get('/users/:email', async (req, res) => {
  try {
    const email = req.params.email;
    const user = await usersCollection.findOne({ email });
    if (!user) return res.status(404).send({ error: 'User not found' });
    res.send(user);
  } catch (err) {
    res.status(500).send({ error: 'Failed to get user', details: err.message });
  }
});

app.patch('/users/:email/role', async (req, res) => {
  try {
    const email = req.params.email;
    const { role } = req.body;

    const result = await usersCollection.updateOne(
      { email },
      { $set: { role } }
    );

    res.send(result);
  } catch (err) {
    res.status(500).send({ error: 'Failed to update role', details: err.message });
  }
});

app.get('/users', async (req, res) => {
  try {
    const users = await usersCollection.find().toArray();
    res.send(users);
  } catch (err) {
    res.status(500).send({ error: 'Failed to get users', details: err.message });
  }
});

// DELETE /users/:email
app.delete('/users/:email', async (req, res) => {
  const email = req.params.email;
  try {
    const result = await usersCollection.deleteOne({ email });
    res.send(result);
  } catch (err) {
    res.status(500).send({ error: 'Failed to delete user', details: err.message });
  }
});

////


// POST /donations - Create new donation by restaurant


app.post('/pending-donations', async (req, res) => {
  try {
    const donation = req.body;

    // Validate required fields
    const requiredFields = [
      'title',
      'foodType',
      'quantity',
      'pickupWindow',
      'location',
      'restaurantName',
      'restaurantEmail',
      'image'
    ];
    const missingFields = requiredFields.filter(field => !donation[field]);
    if (missingFields.length > 0) {
      return res.status(400).send({
        error: 'Missing required fields',
        fields: missingFields
      });
    }

    // Add default values
    donation.status = 'Pending';
    donation.createdAt = new Date();
    donation.requestCount = 0;

    const result = await pendingDonationCollection.insertOne(donation);
    res.status(201).send({ insertedId: result.insertedId });
  } catch (err) {
    console.error('Error in POST /pending-donations:', err);
    res.status(500).send({ error: 'Failed to add pending donation', details: err.message });
  }
});



app.get('/pending-donations', async (req, res) => {
  const email = req.query.email;
  if (!email) return res.status(400).send({ error: 'Email is required' });

  try {
    const donations = await pendingDonationCollection
      .find({ restaurantEmail: email })
      .toArray();
    res.send(donations);
  } catch (err) {
    res.status(500).send({ error: 'Failed to fetch donations', details: err.message });
  }
});

// GET /admin/pending-donations
app.get('/admin/pending-donations', async (req, res) => {
  try {
    const donations = await pendingDonationCollection.find({}).toArray(); // fetch all
    res.send(donations);
  } catch (err) {
    res.status(500).send({ error: 'Failed to fetch all pending donations', details: err.message });
  }
});



// PATCH /pending-donations/:id
app.patch('/pending-donations/:id', async (req, res) => {
  const { id } = req.params;
  const updatedData = req.body;

  try {
    const result = await pendingDonationCollection.updateOne(
      { _id: new ObjectId(id), status: { $ne: 'Rejected' } },
      { $set: updatedData }
    );
    res.send(result);
  } catch (err) {
    res.status(500).send({ error: 'Failed to update donation', details: err.message });
  }
});

///////////

// Add this route to your backend server
app.get('/restaurant-requests', async (req, res) => {
  try {
    const { restaurantEmail } = req.query;
    
    if (!restaurantEmail) {
      return res.status(400).send({ message: 'Restaurant email is required' });
    }

    // Find all requests for this restaurant
    const requests = await requestsCollection.find({
      restaurantEmail: restaurantEmail
    }).sort({ createdAt: -1 }).toArray(); // Sort by newest first

    res.send(requests);
  } catch (err) {
    console.error('Error in GET /restaurant-requests:', err);
    res.status(500).send({ error: 'Failed to fetch requests', details: err.message });
  }
});



// Accept a request and reject others for the same donation
app.patch('/requests/:id/accept', async (req, res) => {
  try {
    const { id } = req.params;

    const acceptedRequest = await requestsCollection.findOne({ _id: new ObjectId(id) });
    if (!acceptedRequest) {
      return res.status(404).send({ error: 'Request not found' });
    }

    // Accept the selected request
    await requestsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { status: 'Accepted' } }
    );

    // Reject all other requests for the same donation
    await requestsCollection.updateMany(
      {
        donationId: acceptedRequest.donationId,
        _id: { $ne: new ObjectId(id) }
      },
      { $set: { status: 'Rejected' } }
    );

    // Optionally update the donation document's status
    await donationCollection.updateOne(
      { _id: new ObjectId(acceptedRequest.donationId) },
      { $set: { status: 'Requested' } }
    );

    res.send({ message: 'Request accepted and others rejected' });
  } catch (err) {
    console.error('Error accepting request:', err);
    res.status(500).send({ error: 'Failed to accept request' });
  }
});



// Reject a specific request
app.patch('/requests/:id/reject', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await requestsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { status: 'Rejected' } }
    );

    res.send({ message: 'Request rejected', result });
  } catch (err) {
    console.error('Error rejecting request:', err);
    res.status(500).send({ error: 'Failed to reject request' });
  }
});


//////////

// GET /my-requests/:requesterId
// GET /my-requests/:email
app.get('/my-requests/:email', async (req, res) => {
  try {
    const { email } = req.params;
    const requests = await requestsCollection
      .find({ charityEmail: email }) 
      .toArray();

    res.send(requests);
  } catch (err) {
    console.error('Error fetching requests:', err);
    res.status(500).send({ error: 'Failed to fetch requests' });
  }
});

app.get('/latest-charity-requests', async (req, res) => {
  try {
    const latestRequests = await requestsCollection
      .find({})
      .sort({ createdAt: -1 }) // Sort by newest
      .limit(3)
      .toArray();

    res.send(latestRequests);
  } catch (err) {
    console.error('Error fetching latest charity requests:', err);
    res.status(500).send({ error: 'Failed to fetch latest charity requests' });
  }
});



// DELETE /requests/:requestId
app.delete('/requests/:requestId', async (req, res) => {
  try {
    const { requestId } = req.params;

    const request = await requestsCollection.findOne({ _id: new ObjectId(requestId) });

    if (!request) return res.status(404).send({ error: 'Request not found' });
    
    if (request.status !== 'Pending') {
      return res.status(400).send({ error: 'Only pending requests can be canceled' });
    }

    // 1. Delete the request
    const result = await requestsCollection.deleteOne({ _id: new ObjectId(requestId) });

    // 2. Set donation status to 'Available' and remove assigned charity (optional)
    await donationCollection.updateOne(
      { _id: new ObjectId(request.donationId) },
      {
        $set: { status: 'Available' },
        $unset: { charity: "" } // optional: remove assigned charity field
      }
    );

    res.send({ message: 'Request cancelled and donation is available again', result });

  } catch (err) {
    res.status(500).send({ error: 'Failed to cancel request', details: err.message });
  }
});



// Test endpoint to check if route is working
app.get('/charity/:charityEmail/test', (req, res) => {
  res.json({ 
    message: 'Route is working!', 
    charityEmail: req.params.charityEmail,
    timestamp: new Date()
  });
});

// Get received donations (picked up) for charity - separate from pickups endpoint
app.get('/charity/:charityEmail/received-donations', async (req, res) => {
  try {
    const charityEmail = req.params.charityEmail;
    console.log('🔍 Fetching received donations for charity:', charityEmail);

    const receivedDonations = await requestsCollection.aggregate([
      {
        $match: {
          requesterId: charityEmail,
          status: "Picked Up" // Only completed pickups
        }
      },
      {
        $addFields: {
          donationObjectId: { $toObjectId: "$donationId" }
        }
      },
      {
        $lookup: {
          from: "donations",
          localField: "donationObjectId",
          foreignField: "_id",
          as: "donationDetails"
        }
      },
      { $unwind: "$donationDetails" },
      {
        $project: {
          _id: 1,
          donationId: "$donationId", // Keep the original donation ID for reviews
          donationTitle: "$donationDetails.title",
          restaurant: "$donationDetails.restaurant",
          location: "$donationDetails.location",
          foodType: "$donationDetails.foodType",
          donationQuantity: "$donationDetails.quantity_kg",
          pickupTime: 1,
          confirmedAt: 1,
          status: 1
        }
      },
      { 
        $sort: { 
          confirmedAt: -1, // Show most recently picked up first
          pickupTime: -1 
        } 
      }
    ]).toArray();

    console.log('✅ Found received donations:', receivedDonations.length);
    res.json(receivedDonations);
  } catch (err) {
    console.error('❌ Error fetching received donations:', err);
    res.status(500).json({ error: 'Failed to fetch received donations', details: err.message });
  }
});

// Add review to a donation
app.post('/donations/:donationId/reviews', async (req, res) => {
  try {
    const donationId = req.params.donationId;
    const { userId, userName, rating, comment } = req.body;

    console.log('📝 Adding review for donation:', donationId);

    // Validate input
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }

    if (!comment || comment.trim().length === 0) {
      return res.status(400).json({ message: 'Comment is required' });
    }

    // Check if donation exists
    const donation = await donationsCollection.findOne({ _id: new ObjectId(donationId) });
    if (!donation) {
      return res.status(404).json({ message: 'Donation not found' });
    }

    // Check if user already reviewed this donation
    const existingReview = await reviewsCollection.findOne({
      donationId: donationId,
      userId: userId
    });

    if (existingReview) {
      return res.status(400).json({ message: 'You have already reviewed this donation' });
    }

    // Create review
    const review = {
      donationId: donationId,
      userId: userId,
      userName: userName,
      rating: parseInt(rating),
      comment: comment.trim(),
      createdAt: new Date()
    };

    const result = await reviewsCollection.insertOne(review);

    console.log('✅ Review added successfully:', result.insertedId);
    res.status(201).json({ 
      message: 'Review submitted successfully',
      reviewId: result.insertedId 
    });
  } catch (err) {
    console.error('❌ Error adding review:', err);
    res.status(500).json({ error: 'Failed to submit review', details: err.message });
  }
});

// Get reviews for a donation (optional - for displaying reviews)
app.get('/donations/:donationId/reviews', async (req, res) => {
  try {
    const donationId = req.params.donationId;
    
    const reviews = await reviewsCollection.find({ 
      donationId: donationId 
    }).sort({ createdAt: -1 }).toArray();

    res.json(reviews);
  } catch (err) {
    console.error('❌ Error fetching reviews:', err);
    res.status(500).json({ error: 'Failed to fetch reviews', details: err.message });
  }
});














// Returns all requests with status "Accepted" assigned to this charity (requesterId)
app.get('/pickups/:charityEmail', async (req, res) => {
  try {
    const charityEmail = req.params.charityEmail;
    console.log('🔍 Searching for pickups with charity email:', charityEmail);

    const pickups = await requestsCollection.aggregate([
      {
        $match: {
          requesterId: charityEmail,
          status: { $in: ["Accepted", "Picked Up"] } // "Accepted" means ready for pickup
        }
      },
      {
        $addFields: {
          donationObjectId: { $toObjectId: "$donationId" }
        }
      },
      {
        $lookup: {
          from: "donations",
          localField: "donationObjectId",
          foreignField: "_id",
          as: "donationDetails"
        }
      },
      { $unwind: "$donationDetails" },
      {
        $project: {
          _id: 1, // Include the request ID for confirm action
          donationTitle: "$donationDetails.title",
          restaurant: "$donationDetails.restaurantName",
          location: "$donationDetails.location",
          foodType: "$donationDetails.foodType",
          donationQuantity: "$donationDetails.quantity_kg",
          pickupTime: 1,
          status: 1,
          // Map "Accepted" to "Assigned" for frontend consistency
          displayStatus: {
            $switch: {
              branches: [
                { case: { $eq: ["$status", "Accepted"] }, then: "Assigned" },
                { case: { $eq: ["$status", "Picked Up"] }, then: "Picked Up" }
              ],
              default: "$status"
            }
          }
        }
      },
      { 
        $sort: { 
          status: 1, // Show "Accepted" (ready for pickup) first
          pickupTime: -1 
        } 
      }
    ]).toArray();

    console.log('✅ Found pickups:', pickups.length);
    res.send(pickups);
  } catch (err) {
    console.error('❌ Error fetching pickups:', err);
    res.status(500).send({ error: 'Failed to fetch pickups', details: err.message });
  }
});

// Confirm pickup endpoint - updates status from "Accepted" to "Picked Up"
app.patch('/pickups/:requestId/confirm', async (req, res) => {
  try {
    const requestId = req.params.requestId;
    console.log('🔄 Confirming pickup for request:', requestId);
    
    const result = await requestsCollection.updateOne(
      { 
        _id: new ObjectId(requestId),
        status: "Accepted" // Only allow confirming if status is "Accepted"
      },
      { 
        $set: { 
          status: "Picked Up",
          confirmedAt: new Date()
        } 
      }
    );

    console.log('✅ Update result:', result);

    if (result.matchedCount === 0) {
      return res.status(404).json({ message: 'Pickup request not found or already confirmed' });
    }

    if (result.modifiedCount === 0) {
      return res.status(400).json({ message: 'Pickup was already confirmed or could not be updated' });
    }

    res.json({ message: 'Pickup confirmed successfully' });
  } catch (err) {
    console.error('❌ Error confirming pickup:', err);
    res.status(500).json({ error: 'Failed to confirm pickup', details: err.message });
  }
});


//////////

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