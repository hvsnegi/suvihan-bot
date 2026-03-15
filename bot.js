const express = require('express');

const { Client, LocalAuth } = require('whatsapp-web.js');

const qrcode = require('qrcode-terminal');

const sqlite3 = require('sqlite3').verbose();

const rateLimit = require('express-rate-limit');

const winston = require('winston');

const path = require('path'); // Added for our new HTML file



const app = express();

app.set('trust proxy', 1); // Trust Caddy Proxy

app.use(express.json());



// ==========================================

// í ½í´“ PWA & STATIC FILES

// ==========================================

app.use('/icons', express.static('icons'));

app.use(express.static(__dirname)); 



// ==========================================

// í ½í»¡ï¸ SECURITY & LOGGING

// ==========================================

const logger = winston.createLogger({

  level: 'info',

  format: winston.format.json(),

  transports: [

    new winston.transports.File({ filename: 'error.log', level: 'error' }),

    new winston.transports.File({ filename: 'combined.log' })

  ]

});



const limiter = rateLimit({

  windowMs: 15 * 60 * 1000, 

  max: 100, 

  message: "Too many requests, please try again later."

});

app.use(limiter); 



// ==========================================

// í ½í·„ï¸ DATABASE SETUP

// ==========================================

const db = new sqlite3.Database('./cab_bot.db', (err) => {

    if (err) logger.error("DB Connection Error:", err);

    else console.log("Connected to SQLite Database");

});



// ==========================================

// í ¾í´– WHATSAPP BOT

// ==========================================

const client = new Client({

    authStrategy: new LocalAuth(),

    puppeteer: { args: ['--no-sandbox', '--disable-setuid-sandbox'] }

});



client.on('qr', qr => { qrcode.generate(qr, {small: true}); });

client.on('ready', () => { console.log('WhatsApp Bot is Ready!'); });



client.on('message', async msg => {

    const text = msg.body.toLowerCase().trim();

    

    if (text === 'book') {

        const link = `https://suvihan.in/book?user=${msg.from}`;

        client.sendMessage(msg.from, `Welcome to Suvihan! í ½íº–\n\nClick here to book your convenient ride instantly:\n${link}`);

    }

});

client.initialize();



// ==========================================

// í ¾í·‘â€í ¾í´â€í ¾í·‘ PASSENGER UI 

// ==========================================

// This now cleanly points to your new booking.html file

app.get('/book', (req, res) => {

    res.sendFile(path.join(__dirname, 'booking.html'));

});



// ==========================================

// í ½íº– DRIVER UI 

// ==========================================

app.get('/driver', async (req, res) => {

    const phone = req.query.phone;

    if(!phone) return res.send("Invalid Link. Please open from WhatsApp.");

    

    res.send(`

    <!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">

    <title>Driver Dashboard</title>

    <link rel="manifest" href="/manifest.json">

    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

    <style>

        body { font-family: -apple-system, sans-serif; background: #f0f2f5; padding: 15px; text-align: center; color: #333; }

        .card { background: white; padding: 15px; border-radius: 12px; margin-bottom: 15px; text-align: left; }

        .btn { display: inline-block; padding: 10px 15px; border-radius: 8px; font-weight: bold; text-align: center; margin-top: 5px; color: white; border: none; width: 100%; box-sizing: border-box; text-decoration: none;}

        .btn-blue { background: #3498db; } .btn-green { background: #2ecc71; }

        .manifest-item { border-bottom: 1px solid #eee; padding: 15px 0; display: flex; flex-direction: column; gap: 8px; }

        .m-header { display: flex; justify-content: space-between; align-items: center; }

        .seat-badge { background: #2c3e50; color: white; padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: bold; }

        .m-actions { display: flex; gap: 10px; margin-top: 5px; }

    </style></head><body>



        <h2 style="text-align:center;"><i class="fa-solid fa-taxi"></i> My Schedule</h2>

        

        <div class="card">

            <h3 style="margin-top:0; border-bottom:2px solid #f0f2f5; padding-bottom:10px;">

                <i class="fa-solid fa-clipboard-list"></i> Passenger Manifest

            </h3>

            <div class="manifest-item">

                <div class="m-header">

                    <span class="seat-badge">Seat 1</span>

                    <b>Ramesh, 32</b>

                </div>

                <div><i class="fa-solid fa-location-dot" style="color:#27ae60;"></i> <b>Pickup:</b> ISBT Dehradun</div>

                <div><i class="fa-solid fa-flag-checkered" style="color:#c0392b;"></i> <b>Drop:</b> Srinagar</div>

                <div class="m-actions">

                    <a href="tel:919876543210" class="btn btn-blue" style="width:50%;"><i class="fa-solid fa-phone"></i> Call</a>

                    <a href="https://www.google.com/maps/search/?api=1&query=\$30.2892,78.0042" target="_blank" class="btn btn-green" style="width:50%;"><i class="fa-solid fa-diamond-turn-right"></i> Map</a>

                </div>

            </div>

        </div>

        

        <script>

            if ('serviceWorker' in navigator) {

                window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));

            }

        </script>

    </body></html>`);

});



// ==========================================

// í ½íº€ START SERVER

// ==========================================

const PORT = 3000;

app.listen(PORT, () => {

    console.log(`í ½íº€ Web Server Running on Port ${PORT}`);

});
