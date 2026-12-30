const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const { getClusterStats } = require('./db-manager');
const authRoutes = require('./routes/auth');
const orderRoutes = require('./routes/orders');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// MongoDB Connection for payments system (Cluster 3-10 reserved for payments)
const MONGODB_URI = process.env.MONGODB_URI || process.env.MONGODB_URI_3;

mongoose.connect(MONGODB_URI, {
  serverSelectionTimeoutMS: 5000,
})
  .then(() => console.log('MongoDB connected for payments system'))
  .catch((err) => console.error('MongoDB connection error:', err.message));

// ========== EXISTING CLUSTER STATS ENDPOINTS ==========

app.get('/api/stats', async (req, res) => {
    try {
        const stats = await getClusterStats();
        res.json({ success: true, data: stats });
    } catch (error) {
        console.error('Error fetching cluster stats:', error);
        res.status(500).json({ success: false, error: 'Internal Server Error' });
    }
});

app.get('/api/external/stats-embed', async (req, res) => {
    try {
        const stats = await getClusterStats();
        const externalData = stats.map(s => ({
            name: s.clusterName,
            status: s.status,
            storagePercent: s.usedStoragePercent
        }));
        res.json({ success: true, data: externalData });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to fetch data for external source.' });
    }
});

// ========== PAYMENTS API ROUTES ==========

app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    console.log(`Payment API endpoints active at /api/auth and /api/orders`);
});
