const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
require('dotenv').config();
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  } // Required for Render databases outside of the internal network
});

// Initialize database schema
async function initDB() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS orders (
                id SERIAL PRIMARY KEY,
                session_id VARCHAR(255) NOT NULL,
                items JSONB DEFAULT '[]',
                total DECIMAL(10, 2) DEFAULT 0,
                status VARCHAR(50) DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log('Database schema initialized.');
    } catch (err) {
        console.error('Error initializing database:', err);
    }
}
initDB();

// API Routes

// Sync Cart (Upsert pending order for session)
app.post('/api/cart', async (req, res) => {
    const { sessionId, items, total } = req.body;
    
    if (!sessionId) {
        return res.status(400).json({ error: 'Session ID is required' });
    }

    try {
        // Check if there's a pending cart for this session
        const existingResult = await pool.query(
            'SELECT id FROM orders WHERE session_id = $1 AND status = $2',
            [sessionId, 'pending']
        );

        if (existingResult.rows.length > 0) {
            // Update existing pending cart
            await pool.query(
                'UPDATE orders SET items = $1, total = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
                [JSON.stringify(items), total, existingResult.rows[0].id]
            );
        } else {
            // Insert new pending cart
            await pool.query(
                'INSERT INTO orders (session_id, items, total, status) VALUES ($1, $2, $3, $4)',
                [sessionId, JSON.stringify(items), total, 'pending']
            );
        }

        res.json({ message: 'Cart synced successfully' });
    } catch (err) {
        console.error('Error syncing cart:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Place Order (Mark pending order as completed)
app.post('/api/order', async (req, res) => {
    const { sessionId } = req.body;

    if (!sessionId) {
        return res.status(400).json({ error: 'Session ID is required' });
    }

    try {
        const result = await pool.query(
            'UPDATE orders SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE session_id = $2 AND status = $3 RETURNING *',
            ['completed', sessionId, 'pending']
        );

        if (result.rows.length > 0) {
            res.json({ message: 'Order placed successfully', order: result.rows[0] });
        } else {
            res.status(404).json({ error: 'No pending cart found for this session' });
        }
    } catch (err) {
        console.error('Error placing order:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get Orders for Admin
app.get('/api/admin/orders', async (req, res) => {
    // Basic Auth Check
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(401).json({ error: 'Missing Authorization header' });
    }

    const auth = Buffer.from(authHeader.split(' ')[1], 'base64').toString().split(':');
    const user = auth[0];
    const pass = auth[1];

    if (user !== 'admin' || pass !== 'roohi_admin123') {
        return res.status(401).json({ error: 'Invalid credentials' });
    }

    try {
        const result = await pool.query('SELECT * FROM orders ORDER BY updated_at DESC');
        res.json({ orders: result.rows });
    } catch (err) {
        console.error('Error fetching admin orders:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.listen(port, () => {
    console.log(`Server listening at http://localhost:${port}`);
});
