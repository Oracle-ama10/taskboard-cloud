// api/server.js
// Main entry point for Task Board API
// ENGSE207 - Week 7 Cloud Version (PaaS Ready)

const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { healthCheck } = require('./src/config/database');
const taskRoutes = require('./src/routes/taskRoutes');
const { errorHandler, notFoundHandler } = require('./src/middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================
// 🔍 Debugging Environment (สำคัญมากบน Railway)
// ============================================
console.log('--- Environment Check ---');
console.log("DATABASE_URL Connection:", process.env.DATABASE_URL ? "✅ Set" : "❌ Missing");
console.log("Port Configuration:", PORT);
console.log("Node Env:", process.env.NODE_ENV || 'development');
console.log('-------------------------');

// ============================================
// 🛡️ CORS Configuration
// ============================================
// 
const corsOptions = {
    origin: function (origin, callback) {
        const allowedOrigins = [
            'http://localhost:3000',
            'http://localhost:8080',
            'https://localhost',
            /\.railway\.app$/  // ✅ อนุญาตทุก URL ที่ลงท้ายด้วย .railway.app
        ];
        
        // อนุญาต requests ที่ไม่มี origin (เช่น curl หรือเครื่องมือทดสอบ)
        if (!origin) return callback(null, true);
        
        const isAllowed = allowedOrigins.some(allowed => {
            if (allowed instanceof RegExp) return allowed.test(origin);
            return allowed === origin;
        });
        
        if (isAllowed) {
            callback(null, true);
        } else {
            console.log('⚠️ CORS Blocked Origin:', origin);
            // สำหรับ Lab นี้ เราจะอนุญาตไปก่อนเพื่อความสะดวกในการ Debug
            callback(null, true); 
        }
    },
    credentials: true
};

app.use(cors(corsOptions));

// ============================================
// ⚙️ Middleware
// ============================================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev')); // ใช้ 'dev' เพื่อให้ log สั้นและอ่านง่ายบน Cloud Dashboard

// ============================================
// 🚀 Routes
// ============================================

// Health check endpoint (Railway จะใช้ตัวนี้ตรวจสอบว่า App รันรอดไหม)
app.get('/api/health', async (req, res) => {
    const dbHealth = await healthCheck();
    const healthy = dbHealth.status === 'healthy';

    res.status(healthy ? 200 : 503).json({
        status: healthy ? 'healthy' : 'unhealthy',
        timestamp: new Date().toISOString(),
        database: dbHealth
    });
});

// Endpoint สำหรับการ Debug ตัวแปรสภาพแวดล้อม (มีประโยชน์มากเวลาเชื่อมต่อ DB ไม่ติด)
app.get("/api/debug/env", (req, res) => {
  res.json({
    HAS_DATABASE_URL: !!process.env.DATABASE_URL,
    PGHOST: process.env.PGHOST,
    PGPORT: process.env.PGPORT,
    PGDATABASE: process.env.PGDATABASE,
    NODE_ENV: process.env.NODE_ENV
  });
});

app.use('/api/tasks', taskRoutes);

// ============================================
// 🛠️ Error Handling
// ============================================
app.use(notFoundHandler);
app.use(errorHandler);

// ============================================
// 🏁 Start Server
// ============================================
const startServer = async () => {
    try {
        const dbHealth = await healthCheck();
        
        if (dbHealth.status !== 'healthy') {
            console.error('❌ Initial DB connection failed:', dbHealth.error);
            console.log('⏳ Retrying in 5 seconds...');
            setTimeout(startServer, 5000);
            return;
        }

        app.listen(PORT, '0.0.0.0', () => {
            console.log(`
🚀 Task Board API is Online!
📡 Port: ${PORT}
🌍 URL: https://<your-project>.railway.app/api
            `);
        });

    } catch (error) {
        console.error('❌ Start server error:', error.message);
        setTimeout(startServer, 5000);
    }
};

startServer();