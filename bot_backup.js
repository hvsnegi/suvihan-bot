const qrcode = require('qrcode-terminal');

const { Client, LocalAuth } = require('whatsapp-web.js');

const express = require('express');

const sqlite3 = require('sqlite3').verbose();

const cors = require('cors');



const app = express();
// Ì†ΩÌ¥ì Open the icons folder to the internet

app.use('/icons', express.static('icons'));

// Ì†ΩÌ¥ì Open the main folder so manifest.json and sw.js can be read

app.use(express.static(__dirname));
app.use(express.static(__dirname));
app.use(express.json());

app.use(cors());



// ==========================================

// Ì†ΩÌ∑ÑÔ∏è DATABASE SETUP

// ==========================================

const db = new sqlite3.Database('./cab_bot.db', (err) => {

    if (err) console.error(err.message);

    console.log('Connected to SQLite Database');

});



db.run(`CREATE TABLE IF NOT EXISTS trips (

    id TEXT PRIMARY KEY, 

    date TEXT, 

    time TEXT, 

    driverName TEXT, 

    driverPhone TEXT, 

    start_loc TEXT, 

    end_loc TEXT, 

    bookedSeats TEXT

)`);



function getIndiaDate() {

    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

}



function createTrip(data) {

    return new Promise((resolve, reject) => {

        db.run("INSERT INTO trips (id, date, time, driverName, driverPhone, start_loc, end_loc, bookedSeats) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",

        [data.id, data.date, data.time, data.driverName, data.driverPhone, data.start_loc, data.end_loc, JSON.stringify(data.bookedSeats)], function(err) {

            if(err) reject(err); else resolve();

        });

    });

}



function getDriverTrips(phone) {

    return new Promise((resolve, reject) => {

        const today = getIndiaDate();

        db.all("SELECT * FROM trips WHERE driverPhone = ? AND date >= ? ORDER BY date ASC, time ASC", [phone, today], (err, rows) => {

            if (err) reject(err);

            else resolve(rows.map(r => ({...r, bookedSeats: JSON.parse(r.bookedSeats)})));

        });

    });

}



function getTripById(id) {

    return new Promise((resolve, reject) => {

        db.get("SELECT * FROM trips WHERE id = ?", [id], (err, row) => {

            if (err) reject(err);

            else resolve(row ? {...row, bookedSeats: JSON.parse(row.bookedSeats)} : null);

        });

    });

}



function updateSeats(id, seats) {

    return new Promise((resolve, reject) => {

        db.run("UPDATE trips SET bookedSeats = ? WHERE id = ?", [JSON.stringify(seats), id], function(err) {

            if(err) reject(err); else resolve();

        });

    });

}



function deleteTrip(id) {

    return new Promise((resolve, reject) => {

        db.run("DELETE FROM trips WHERE id = ?", [id], function(err) {

            if(err) reject(err); else resolve();

        });

    });

}



// ==========================================

// Ì†ΩÌ≤¨ WHATSAPP BOT

// ==========================================

const client = new Client({

    authStrategy: new LocalAuth(),

    puppeteer: { args: ['--no-sandbox', '--disable-setuid-sandbox'] }

});



let latestQR = "";

let botStatus = "Starting...";



client.on('qr', qr => {

    latestQR = qr;

    botStatus = "Waiting for QR Scan Ì†ΩÌø°";

    qrcode.generate(qr, {small: true}); // Keeps the terminal version just in case

});



client.on('ready', () => {

    latestQR = "";

    botStatus = "Connected & Running Ì†ΩÌø¢";

    console.log('WhatsApp Bot is Ready!');

});



// Auto-restart if WhatsApp kicks the bot off

client.on('disconnected', (reason) => {

    console.log('Disconnected: ', reason);

    botStatus = "Disconnected Ì†ΩÌ¥¥";

    client.destroy();

    setTimeout(() => { client.initialize(); }, 5000); 

});



// The Secret Admin Page

app.get('/admin', (req, res) => {

    let html = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">

    <title>Cab Bot Admin</title>

    <style>body{font-family:sans-serif; text-align:center; padding:20px; background:#f4f6f8;} .card{background:white; padding:20px; border-radius:10px; max-width:400px; margin:auto; box-shadow:0 2px 5px rgba(0,0,0,0.1);}</style></head><body>

    <div class="card"><h2>Bot Status: ${botStatus}</h2>`;

    

    if(latestQR) {

        html += `<div id="qrcode" style="display:flex; justify-content:center; margin:20px;"></div>

        <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>

        <script>new QRCode(document.getElementById("qrcode"), "${latestQR}");</script>

        <p>Scan this with the WhatsApp App (Linked Devices)</p>`;

    } else {

        html += `<p>Bot is connected! No action needed.</p>`;

    }

    

    html += `</div></body></html>`;

    res.send(html);

});


client.on('message', async msg => {

    const text = msg.body.toLowerCase();

    

    // Ì†ΩÌ¥• FIXED: No more port 3000! Completely secure link.

    const SERVER_URL = "https://pahadicab.duckdns.org"; 

    

    if(text === 'driver') {

        const phoneOnly = msg.from.replace(/\D/g, ''); 

        msg.reply(`*Driver Console:*\n${SERVER_URL}/driver?phone=${phoneOnly}`);

    }

    

    if(text === 'book' || text === 'ride' || text === 'cab') {

        msg.reply(`*Book a Seat:*\n${SERVER_URL}/book?user=${msg.from}`);

    }

});



client.initialize();

// ==========================================

// Ì†ΩÌ∫ñ DRIVER CONSOLE (With Manifest & Navigation)

// ==========================================

app.get('/driver', async (req, res) => {

    const phone = req.query.phone;

    if(!phone) return res.send("Invalid Link. Please open from WhatsApp.");

    const trips = await getDriverTrips(phone);



    res.send(`

    <!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">

    <title>Driver Dashboard</title>

    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

    <style>

        body { font-family: -apple-system, sans-serif; background: #f0f2f5; padding: 15px; text-align: center; color: #333; }

        .card { background: white; padding: 15px; border-radius: 12px; margin-bottom: 15px; box-shadow: 0 2px 5px rgba(0,0,0,0.05); text-align: left; }

        .btn { display: inline-block; padding: 10px 15px; border-radius: 8px; text-decoration: none; font-weight: bold; text-align: center; margin-top: 5px; color: white; border: none; cursor: pointer; width: 100%; box-sizing: border-box; }

        .btn-blue { background: #3498db; } .btn-green { background: #2ecc71; } .btn-red { background: #e74c3c; }

        

        /* Manifest Styling */

        .manifest-item { border-bottom: 1px solid #eee; padding: 15px 0; display: flex; flex-direction: column; gap: 8px; }

        .manifest-item:last-child { border-bottom: none; }

        .m-header { display: flex; justify-content: space-between; align-items: center; }

        .seat-badge { background: #2c3e50; color: white; padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: bold; }

        .m-loc { font-size: 14px; color: #555; }

        .m-actions { display: flex; gap: 10px; margin-top: 5px; }



        /* Existing Grid Styles */

        .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 20px 0; background: #fafafa; padding: 20px 10px; border: 2px solid #ddd; border-radius: 30px; }

        .seat { height: 45px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: bold; color: white; cursor: pointer; }

        .free { background: #4CAF50; } .booked { background: #F44336; } .blocked { background: #95a5a6; }

        .driver-seat { grid-area: 1 / 4; height: 45px; border-radius: 50%; border: 2px solid #555; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: bold; color: #555; background: white; }

        

        #s-2 { grid-area: 1 / 1; } #s-1 { grid-area: 1 / 2; } 

        #s-3 { grid-area: 2 / 1; } #s-4 { grid-area: 2 / 2; } #s-5 { grid-area: 2 / 3; } #s-6 { grid-area: 2 / 4; }

        #s-7 { grid-area: 3 / 1; } #s-9 { grid-area: 3 / 4; }

        #s-8 { grid-area: 4 / 1; } #s-10 { grid-area: 4 / 4; }

    </style></head><body>



        <div id="dashboard-view">

            <h2 style="text-align:center;"><i class="fa-solid fa-taxi"></i> My Schedule</h2>

            <div id="trip-list"></div>

            <div class="card" style="text-align:center;">

                <h3>Create New Ride</h3>

                <input type="date" id="newDate" style="padding:10px; width:90%; margin-bottom:10px;">

                <input type="time" id="newTime" value="06:00" style="padding:10px; width:90%; margin-bottom:10px;">

                <select id="route" style="padding:10px; width:90%; margin-bottom:10px;"><option>Dehradun to Garud</option><option>Garud to Dehradun</option></select>

                <button onclick="createTrip()" class="btn btn-blue">Create Ride</button>

            </div>

        </div>



        <div id="manage-view" style="display:none;">

            <button class="btn" style="background:#7f8c8d; margin-bottom:15px;" onclick="location.reload()"><i class="fa-solid fa-arrow-left"></i> Back to Schedule</button>

            

            <div class="card">

                <h3 style="margin-top:0; border-bottom:2px solid #f0f2f5; padding-bottom:10px;">

                    <i class="fa-solid fa-clipboard-list"></i> Passenger Manifest

                </h3>

                <div id="manifest-container"></div>

            </div>



            <div class="card" style="text-align:center;">

                <h3><i class="fa-solid fa-border-all"></i> Seat Map</h3>

                <div class="grid" id="grid"></div>

                <p style="font-size:12px; color:#777;">Tap Green to Block for Offline Passenger.<br>Tap Red to View Details.</p>

                <button class="btn btn-red" onclick="delTrip()"><i class="fa-solid fa-trash-can"></i> Cancel Entire Ride</button>

            </div>

        </div>



        <script>

            let trips = ${JSON.stringify(trips)}, activeTrip = null;

            

            // Ì†ΩÌ∑∫Ô∏è Import Stops for Navigation Links

            const stopCoords = {

                "ISBT Dehradun": {lat: 30.2892, lon: 78.0042}, "Rispana Pul": {lat: 30.2990, lon: 78.0500},

                "Rishikesh": {lat: 30.0869, lon: 78.2676}, "Devprayag": {lat: 30.1459, lon: 78.5999},

                "Srinagar": {lat: 30.2201, lon: 78.7741}, "Rudraprayag": {lat: 30.2844, lon: 78.9811},

                "Karnaprayag": {lat: 30.2598, lon: 79.2157}, "Gwaldam": {lat: 30.0108, lon: 79.5606},

                "Garur": {lat: 29.8762, lon: 79.6139}

            };



            window.onload = () => {

                document.getElementById('newDate').value = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

                const list = document.getElementById('trip-list');

                if(!trips.length) list.innerHTML = '<p style="text-align:center;">No rides scheduled.</p>';

                trips.forEach(t => list.innerHTML += \`<div class="card" onclick="openM('\${t.id}')" style="cursor:pointer;">

                    <b>\${t.date} | \${t.time}</b><br>\${t.start_loc} ‚ûî \${t.end_loc}

                </div>\`);

            };



            function openM(id) {

                activeTrip = trips.find(x => x.id === id);

                document.getElementById('dashboard-view').style.display = 'none'; 

                document.getElementById('manage-view').style.display = 'block';

                

                renderManifest();

                renderGrid();

            }



            function renderManifest() {

                const con = document.getElementById('manifest-container');

                con.innerHTML = '';

                let hasPassengers = false;



                // Sort seats 1-10

                for(let i=1; i<=10; i++) {

                    const s = activeTrip.bookedSeats[i];

                    if(s && s.passenger !== 'ADMIN_BLOCK') {

                        hasPassengers = true;

                        const phone = s.passenger.split('@')[0];

                        

                        // Generate Map Link (Check if coordinate exists, otherwise search query)

                        let mapLink = \`https://www.google.com/maps/search/?api=1&query=\${encodeURIComponent(s.pickup + " Uttarakhand")}\`;

                        if(stopCoords[s.pickup]) mapLink = \`https://www.google.com/maps/search/?api=1&query=\${stopCoords[s.pickup].lat},\${stopCoords[s.pickup].lon}\`;



                        con.innerHTML += \`

                        <div class="manifest-item">

                            <div class="m-header">

                                <span class="seat-badge">Seat \${i}</span>

                                <b>\${s.gender}, \${s.age || 'N/A'}</b>

                            </div>

                            <div class="m-loc"><i class="fa-solid fa-location-dot" style="color:#27ae60;"></i> <b>Pickup:</b> \${s.pickup}</div>

                            <div class="m-loc"><i class="fa-solid fa-flag-checkered" style="color:#c0392b;"></i> <b>Drop:</b> \${s.dest}</div>

                            

                            <div class="m-actions">

                                <a href="tel:\${phone}" class="btn btn-blue" style="width:50%;"><i class="fa-solid fa-phone"></i> Call</a>

                                <a href="\${mapLink}" target="_blank" class="btn btn-green" style="width:50%;"><i class="fa-solid fa-diamond-turn-right"></i> Map</a>

                            </div>

                            <a href="https://wa.me/\${phone}" target="_blank" class="btn" style="background:#25D366; width:100%; margin-top:5px;"><i class="fa-brands fa-whatsapp"></i> WhatsApp</a>

                        </div>\`;

                    }

                }

                if(!hasPassengers) con.innerHTML = '<p style="text-align:center; color:#777;">No online bookings yet.</p>';

            }



            function renderGrid() {

                const grid = document.getElementById('grid');

                grid.innerHTML = '<div class="driver-seat">DRIVER</div>';

                for(let i=1; i<=10; i++) {

                    let css = 'free'; 

                    if(activeTrip.bookedSeats[i]) css = activeTrip.bookedSeats[i].passenger === 'ADMIN_BLOCK' ? 'blocked' : 'booked';

                    grid.innerHTML += \`<div class="seat \${css}" id="s-\${i}" onclick="toggleBlock(\${i})">\${i}</div>\`;

                }

            }



            function toggleBlock(s) {

                // If it's a real passenger, don't just delete them (safety)

                if(activeTrip.bookedSeats[s] && activeTrip.bookedSeats[s].passenger !== 'ADMIN_BLOCK') {

                    if(!confirm("Cancel Seat " + s + " and remove passenger?")) return;

                }



                // Toggle Logic

                if(activeTrip.bookedSeats[s]) delete activeTrip.bookedSeats[s];

                else activeTrip.bookedSeats[s] = { passenger: 'ADMIN_BLOCK' };



                // Save & Refresh

                fetch('/api/driver/action', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({tripId:activeTrip.id, seat:s}) });

                renderGrid(); renderManifest(); // Update UI instantly

            }



            function createTrip() {

                const r = document.getElementById('route').value, time = document.getElementById('newTime').value, date = document.getElementById('newDate').value;

                let [h, m] = time.split(':'); const ampm = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;

                fetch('/api/driver/create', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({phone:"${phone}", route:r, time:h+':'+m+' '+ampm, date: date}) }).then(()=>location.reload());

            }



            function delTrip() { if(confirm("Delete this trip?")) fetch('/api/driver/delete', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({tripId:activeTrip.id}) }).then(()=>location.reload()); }

        </script>

    </body></html>`);

});

// ==========================================

// Ì†ºÌºç SEO FRONT DOOR (Landing Page)

// ==========================================

app.get('/', (req, res) => {

    res.send(`

    <!DOCTYPE html>

    <html lang="en">

    <head>

        <meta charset="UTF-8">

        <meta name="viewport" content="width=device-width, initial-scale=1.0">

        <title>Pahadi Cab | Shared Taxis & Cabs in Uttarakhand</title>

        <meta name="description" content="Book shared cabs from Dehradun to Garud, Rishikesh, Srinagar, and Rudraprayag. Fast, secure, and instant seat booking via WhatsApp.">

        <meta name="keywords" content="shared cab uttarakhand, taxi dehradun to garud, rishikesh cab, srinagar taxi, whatsapp cab booking, pahadi cab">

        

        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

        <style>

            body { font-family: -apple-system, sans-serif; margin: 0; padding: 0; background: #f4f6f8; color: #333; line-height: 1.6; }

            .hero { background: linear-gradient(135deg, #2c3e50, #3498db); color: white; padding: 60px 20px; text-align: center; }

            .hero h1 { margin: 0; font-size: 2.5em; }

            .hero p { font-size: 1.2em; max-width: 600px; margin: 15px auto; opacity: 0.9; }

            .btn { display: inline-block; background: #2ecc71; color: white; padding: 15px 30px; text-decoration: none; font-size: 1.2em; font-weight: bold; border-radius: 50px; margin-top: 20px; transition: 0.3s; box-shadow: 0 4px 15px rgba(46, 204, 113, 0.4); }

            .btn:hover { background: #27ae60; transform: scale(1.05); }

            .container { max-width: 900px; margin: 40px auto; padding: 0 20px; }

            .features { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin-top: 40px; }

            .card { background: white; padding: 25px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); text-align: center; border-bottom: 4px solid #3498db; }

            .card i { font-size: 2.5em; color: #3498db; margin-bottom: 15px; }

            .routes { background: white; padding: 30px; border-radius: 12px; margin-top: 40px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }

            .routes h3 { margin-top: 0; color: #2c3e50; }

            .route-tags { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 15px; }

            .tag { background: #ecf0f1; padding: 8px 15px; border-radius: 20px; font-size: 0.9em; color: #555; font-weight: bold; border: 1px solid #ddd; }

            footer { text-align: center; padding: 20px; margin-top: 40px; color: #777; font-size: 0.9em; }

        </style>

    </head>

    <body>

        <div class="hero">

            <h1><i class="fa-solid fa-mountain-sun"></i> Pahadi Cab</h1>

            <p>Your instant, secure, and comfortable shared cab service across Devbhoomi Uttarakhand. Book your seat in seconds directly through WhatsApp.</p>

            

            <a href="https://wa.me/917302890527?text=book" class="btn"><i class="fa-brands fa-whatsapp"></i> Book via WhatsApp</a>

        </div>



        <div class="container">

            <h2 style="text-align: center; color: #2c3e50;">Why Ride With Us?</h2>

            <div class="features">

                <div class="card">

                    <i class="fa-solid fa-mobile-screen-button"></i>

                    <h3>Instant Booking</h3>

                    <p>No apps to download. Send a message on WhatsApp, pick your seat on our live map, and get instant confirmation.</p>

                </div>

                <div class="card">

                    <i class="fa-solid fa-map-location-dot"></i>

                    <h3>Verified Stops</h3>

                    <p>Our smart GPS map automatically snaps your pickup and drop locations to the nearest safe, official stops.</p>

                </div>

                <div class="card">

                    <i class="fa-solid fa-shield-halved"></i>

                    <h3>Safe & Secure</h3>

                    <p>Drivers receive exact passenger details instantly, and all seats are tracked live in our secure system.</p>

                </div>

            </div>



            <div class="routes">

                <h3><i class="fa-solid fa-route"></i> Popular Routes & Destinations</h3>

                <p>We provide daily shared Maxi Cab services connecting major towns and villages, including:</p>

                <div class="route-tags">

                    <span class="tag">Dehradun</span> <span class="tag">Rishikesh</span>

                    <span class="tag">Devprayag</span> <span class="tag">Srinagar</span>

                    <span class="tag">Rudraprayag</span> <span class="tag">Karnaprayag</span>

                    <span class="tag">Tharali</span> <span class="tag">Garud</span>

                </div>

            </div>

        </div>



        <footer>

            &copy; 2026 Pahadi Cab Services. All rights reserved.<br>

            Secure bookings powered by automated WhatsApp tracking.

        </footer>

    </body>

    </html>

    `);

});


// ==========================================

// Ì†ΩÌ∫Ä PASSENGER BOOKING (React Version)

// ==========================================

app.get('/book', (req, res) => {

    // We simply send the file. React handles the logic on the user's phone.

    res.sendFile(__dirname + '/booking.html');

});


// ==========================================

// Ì†ΩÌ¥å API ENDPOINTS

// ==========================================

app.get('/api/client/get', (req, res) => { 

    db.all("SELECT * FROM trips WHERE date = ?", [req.query.date], (err, rows) => { 

        res.json({trips: err ? [] : rows.map(r => ({...r, bookedSeats: JSON.parse(r.bookedSeats)}))}); 

    }); 

});



app.post('/api/driver/create', async (req, res) => {

    const { phone, route, time, date } = req.body; 

    const [start, end] = route.split(' to ');

    await createTrip({ id: date + '_' + Date.now(), date: date, time, driverName: "Driver", driverPhone: phone, start_loc: start, end_loc: end, bookedSeats: {} });

    res.json({ success: true });

});



app.post('/api/driver/action', async (req, res) => {

    const trip = await getTripById(req.body.tripId);

    if(trip) {

        if(trip.bookedSeats[req.body.seat]) delete trip.bookedSeats[req.body.seat];

        else trip.bookedSeats[req.body.seat] = { passenger: 'ADMIN_BLOCK' };

        await updateSeats(req.body.tripId, trip.bookedSeats);

    }

    res.json({ success: true });

});



app.post('/api/driver/delete', async (req, res) => {

    await deleteTrip(req.body.tripId);

    res.json({ success: true });

});



app.post('/api/confirm', async (req, res) => {

    try {

        const trip = await getTripById(req.body.tripId);

        if(trip && !trip.bookedSeats[req.body.seat]) {

            // Save the new passenger details into the database

            trip.bookedSeats[req.body.seat] = { 

                passenger: req.body.user, 

                dest: req.body.drop || 'Web',

                pickup: req.body.pickup || 'Web',

                age: req.body.age || 'N/A',

                gender: req.body.gender || 'N/A'

            };

            await updateSeats(req.body.tripId, trip.bookedSeats);

            

            const passengerId = req.body.user; 

            const driverId = trip.driverPhone + "@c.us"; 

            

            const eChk = String.fromCodePoint(0x2705); const eCal = String.fromCodePoint(0x1F4C5); const eClk = String.fromCodePoint(0x23F0);

            const ePin = String.fromCodePoint(0x1F4CD); const eSeat = String.fromCodePoint(0x1F4BA); const eStop = String.fromCodePoint(0x1F6D1);

            const eBell = String.fromCodePoint(0x1F514); const ePhone = String.fromCodePoint(0x1F4DE); const eUser = String.fromCodePoint(0x1F464);



            // Message sent to Passenger

            const passMsg = `${eChk} *Booking Confirmed!*\n${eCal} ${trip.date} | ${eClk} ${trip.time}\n${eUser} Passenger: ${req.body.gender}, Age ${req.body.age}\n${eSeat} Seat: ${req.body.seat}\n${ePin} Pickup: ${req.body.pickup}\n${eStop} Drop: ${req.body.drop}`;

            client.sendMessage(passengerId, passMsg).catch(e => console.error(e));



            // Message sent to Driver

            const passengerPhoneOnly = passengerId.split('@')[0];

            const driverMsg = `${eBell} *New Booking Alert!*\n${eCal} ${trip.date} | ${eClk} ${trip.time}\n${eSeat} Seat ${req.body.seat} booked.\n${eUser} ${req.body.gender}, Age ${req.body.age}\n${ePin} Pickup: ${req.body.pickup}\n${eStop} Drop: ${req.body.drop}\n${ePhone} Passenger: wa.me/${passengerPhoneOnly}`;

            client.sendMessage(driverId, driverMsg).catch(e => console.error(e));

            

            return res.json({success:true});

        }

        res.json({success:false, message:'Taken'});

    } catch (err) { res.json({success:false, message:'Server Error'}); }

});



// ==========================================

// Ì†ΩÌ±ë MASTER ADMIN DASHBOARD (God Mode)

// ==========================================

function getAllTripsAdmin() {

    return new Promise((resolve, reject) => {

        db.all("SELECT * FROM trips ORDER BY date DESC, time ASC", (err, rows) => {

            if (err) reject(err);

            else resolve(rows.map(r => ({...r, bookedSeats: JSON.parse(r.bookedSeats)})));

        });

    });

}



app.get('/master', async (req, res) => {

    try {

        const trips = await getAllTripsAdmin();

        let html = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">

        <title>God Mode | Admin</title>

        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

        <style>

            body { font-family: sans-serif; background: #f4f6f8; padding: 15px; max-width: 600px; margin: auto; }

            .header { text-align: center; margin-bottom: 20px; color: #2c3e50; }

            .card { background: white; padding: 15px; border-radius: 12px; margin-bottom: 15px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); border-left: 5px solid #2c3e50; }

            .badge { background: #3498db; color: white; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; }

            .btn-del { background: #e74c3c; color: white; border: none; padding: 10px; border-radius: 6px; cursor: pointer; width: 100%; margin-top: 15px; font-weight: bold; }

            .occupancy { margin-top: 15px; font-size: 14px; color: #555; background: #f9f9f9; padding: 10px; border-radius: 6px; }

            .prog-bar { width: 100%; background: #ecf0f1; border-radius: 4px; height: 12px; overflow: hidden; margin-top: 8px; display: flex; }

            .prog-fill { height: 100%; background: #2ecc71; }

            .prog-block { height: 100%; background: #95a5a6; }

            i { margin-right: 5px; }

        </style></head><body>

        <h2 class="header"><i class="fa-solid fa-chess-king"></i> System Fleet Tracker</h2>`;



        if(trips.length === 0) html += `<p style="text-align:center;">No trips currently in the database.</p>`;



        trips.forEach(t => {

            // Calculate exact occupancy for this specific trip

            let bookedCount = 0;

            let blockCount = 0;

            for(let i=1; i<=10; i++) { 

                if(t.bookedSeats[i]) {

                    if(t.bookedSeats[i].passenger === 'ADMIN_BLOCK') blockCount++;

                    else bookedCount++;

                }

            }

            

            let bookedFill = (bookedCount / 10) * 100;

            let blockFill = (blockCount / 10) * 100;



            html += `

            <div class="card">

                <div style="display:flex; justify-content:space-between; margin-bottom:10px; align-items: center;">

                    <b><i class="fa-regular fa-calendar"></i> ${t.date} | ${t.time}</b>

                    <span class="badge"><i class="fa-solid fa-phone"></i> ${t.driverPhone}</span>

                </div>

                <div style="font-size: 16px; font-weight: bold;"><i class="fa-solid fa-route" style="color:#e67e22;"></i> ${t.start_loc} ‚ûî ${t.end_loc}</div>

                

                <div class="occupancy">

                    <div>Passengers: <b>${bookedCount}</b> | Offline Blocks: <b>${blockCount}</b> | Open Seats: <b>${10 - bookedCount - blockCount}</b></div>

                    <div class="prog-bar">

                        <div class="prog-fill" style="width:${bookedFill}%;"></div>

                        <div class="prog-block" style="width:${blockFill}%;"></div>

                    </div>

                </div>

                

                <button class="btn-del" onclick="if(confirm('Delete this trip completely?')) fetch('/api/driver/delete', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({tripId:'${t.id}'}) }).then(()=>location.reload());">

                    <i class="fa-solid fa-trash"></i> Delete Trip

                </button>

            </div>`;

        });



        html += `</body></html>`;

        res.send(html);

    } catch(e) { 

        console.error(e);

        res.send("Error loading dashboard."); 

    }

});


app.listen(3000, () => console.log('Ì†ºÌºê Web Server Running on Port 3000'));
