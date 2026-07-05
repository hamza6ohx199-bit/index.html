const express = require('express');
const fs = require('fs');
const path = require('path');
const os = require('os');
const app = express();
const port = 3000;

function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

const { spawn } = require('child_process');
let publicUrl = '';

function startTunnel() {
  console.log('[Tunnel] Starting localtunnel...');
  const tunnel = spawn('npx', ['-y', 'localtunnel', '--port', port.toString()], { shell: true });

  tunnel.stdout.on('data', (data) => {
    const output = data.toString();
    console.log(`[Tunnel] ${output.trim()}`);
    const match = output.match(/your url is: (https:\/\/[a-zA-Z0-9.-]+)/);
    if (match) {
      publicUrl = match[1];
      console.log(`==================================================`);
      console.log(`الرابط العام للمشاركة خارج المنزل (الإنترنت):`);
      console.log(`Public Link: ${publicUrl}`);
      console.log(`==================================================`);
    }
  });

  tunnel.stderr.on('data', (data) => {
    console.error(`[Tunnel Error] ${data.toString()}`);
  });

  tunnel.on('close', (code) => {
    console.log(`[Tunnel] closed with code ${code}. Restarting in 5s...`);
    setTimeout(startTunnel, 5000);
  });
}

// Start the tunnel helper
startTunnel();

app.use(express.json({ limit: '10mb' }));

// السماح بالطلبات من أي مصدر (CORS) لدعم تشغيل الملف مباشرة
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// تقديم الملفات الساكنة من المجلد الحالي
app.use(express.static(__dirname));

const dbPath = path.join(__dirname, 'db.json');

// دالة لقراءة قاعدة البيانات
const readDB = () => {
  try {
    if (!fs.existsSync(dbPath)) {
      const defaultDB = {
        users: [],
        rooms: [],
        chores: [
          { id: "c1", name: "🧹 تنظيف الأرضيات", name_en: "Cleaning Floors", points: 15 },
          { id: "c2", name: "🍽️ غسيل المواعين", name_en: "Washing Dishes", points: 10 },
          { id: "c3", name: "👕 ترتيب الملابس", name_en: "Organizing Clothes", points: 12 },
          { id: "c4", name: "🛏️ ترتيب السرير", name_en: "Making the Bed", points: 5 },
          { id: "c5", name: "🧽 مسح الغبار", name_en: "Dusting", points: 8 },
          { id: "c6", name: "🧺 غسيل وكي الملابس", name_en: "Laundry & Ironing", points: 18 },
          { id: "c7", name: "🍳 إعداد الطعام", name_en: "Cooking Meals", points: 20 }
        ],
        battleHistory: [],
        systemLogs: []
      };
      fs.writeFileSync(dbPath, JSON.stringify(defaultDB, null, 2), 'utf-8');
      return defaultDB;
    }
    const data = fs.readFileSync(dbPath, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    console.error("خطأ أثناء قراءة قاعدة البيانات:", err);
    return { users: [], rooms: [], chores: [], battleHistory: [], systemLogs: [] };
  }
};

// دالة لكتابة قاعدة البيانات
const writeDB = (data) => {
  try {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error("خطأ أثناء الكتابة في قاعدة البيانات:", err);
    return false;
  }
};

// روابط الـ API
app.get('/api/db', (req, res) => {
  res.json(readDB());
});

app.post('/api/db', (req, res) => {
  const success = writeDB(req.body);
  if (success) {
    res.json({ success: true, message: 'تم حفظ البيانات بنجاح!' });
  } else {
    res.status(500).json({ success: false, message: 'فشل حفظ البيانات في الملف المحلي.' });
  }
});

app.get('/api/server-info', (req, res) => {
  const localIP = getLocalIP();
  res.json({
    localIP: localIP,
    serverUrl: `http://${localIP}:${port}`,
    publicUrl: publicUrl
  });
});

// الصفحة الرئيسية للموقع
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(port, () => {
  const localIP = getLocalIP();
  console.log(`==================================================`);
  console.log(`السيرفر شغال دلوقتي على الروابط دي:`);
  console.log(`Local:    http://localhost:${port}`);
  console.log(`Network:  http://${localIP}:${port}`);
  console.log(`==================================================`);
});