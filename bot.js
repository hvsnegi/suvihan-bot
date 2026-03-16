<!DOCTYPE html>

<html lang="en">

<head>

    <meta charset="UTF-8">

    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <title>Pahadi Cab | Book Your Seat</title>

    <style>

        body { font-family: sans-serif; margin: 0; padding: 20px; background: #f4f7f6; color: #333; }

        .container { max-width: 500px; margin: auto; background: white; padding: 20px; border-radius: 15px; box-shadow: 0 4px 10px rgba(0,0,0,0.1); }

        h2 { text-align: center; color: #00baf2; }

        label { display: block; margin: 15px 0 5px; font-weight: bold; }

        input { width: 100%; padding: 12px; border: 1px solid #ddd; border-radius: 8px; box-sizing: border-box; font-size: 16px; }

        .btn { background: #00baf2; color: white; border: none; width: 100%; padding: 15px; border-radius: 8px; font-size: 18px; font-weight: bold; margin-top: 20px; cursor: pointer; }

        .taxi-card { border: 1px solid #eee; padding: 15px; border-radius: 10px; margin-top: 15px; background: #fafafa; }

        .seats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 15px; }

        .seat { padding: 10px; border: 1px solid #ccc; text-align: center; border-radius: 5px; cursor: pointer; }

        .seat.booked { background: #ff4d4d; color: white; cursor: not-allowed; }

        .seat.selected { background: #2ecc71; color: white; }

    </style>

</head>

<body>

    <div class="container" id="app">

        <h2>Ì†ΩÌ∫ñ Pahadi Cab Booking</h2>

        

        <div id="search-view">

            <label>Select Date</label>

            <input type="date" id="travelDate">

            <button class="btn" onclick="searchTaxis()">Search Taxis</button>

        </div>



        <div id="results-view" style="display:none;">

            <h3>Available Taxis</h3>

            <div id="taxi-list"></div>

        </div>



        <div id="seat-view" style="display:none;">

            <button onclick="showSearch()" style="background:none; border:none; color:#00baf2; cursor:pointer;">‚Üê Back to results</button>

            <h3>Select Your Seats</h3>

            <div class="seats-grid" id="seats-container"></div>

            <button class="btn" onclick="confirmBooking()">Confirm My Seat</button>

        </div>

    </div>



    <script>

        let selectedTaxi = null;

        let selectedSeats = [];

        const urlParams = new URLSearchParams(window.location.search);

        const userPhone = urlParams.get('user') || '910000000000@c.us';



        function searchTaxis() {

            const date = document.getElementById('travelDate').value;

            if(!date) return alert("Please pick a date");



            fetch('/api/search', {

                method: 'POST',

                headers: {'Content-Type': 'application/json'},

                body: JSON.stringify({ date })

            })

            .then(res => res.json())

            .then(data => {

                const list = document.getElementById('taxi-list');

                list.innerHTML = '';

                if(data.taxis.length === 0) {

                    list.innerHTML = '<p>No taxis found for this date.</p>';

                } else {

                    data.taxis.forEach(t => {

                        list.innerHTML += `

                            <div class="taxi-card">

                                <b>${t.vehicle}</b> (${t.time})<br>

                                Seats Open: ${t.seatsAvailable}<br>

                                <button class="btn" onclick="viewSeats('${t.id}')" style="padding:8px; font-size:14px;">Select Seats</button>

                            </div>`;

                    });

                }

                document.getElementById('search-view').style.display = 'none';

                document.getElementById('results-view').style.display = 'block';

            });

        }



        function viewSeats(taxiId) {

            selectedTaxi = taxiId;

            fetch('/api/seats?taxiId=' + taxiId)

            .then(res => res.json())

            .then(data => {

                const con = document.getElementById('seats-container');

                con.innerHTML = '';

                for(let i=1; i<=10; i++) {

                    const isBooked = data.bookedSeats.includes(i);

                    con.innerHTML += `<div class="seat ${isBooked ? 'booked' : ''}" onclick="toggleSeat(this, ${i})">${i}</div>`;

                }

                document.getElementById('results-view').style.display = 'none';

                document.getElementById('seat-view').style.display = 'block';

            });

        }



        function toggleSeat(el, num) {

            if(el.classList.contains('booked')) return;

            el.classList.toggle('selected');

            if(selectedSeats.includes(num)) selectedSeats = selectedSeats.filter(s => s !== num);

            else selectedSeats.push(num);

        }



        function confirmBooking() {

            if(selectedSeats.length === 0) return alert("Select at least one seat");

            fetch('/api/book', {

                method: 'POST',

                headers: {'Content-Type': 'application/json'},

                body: JSON.stringify({

                    phone: userPhone,

                    taxiId: selectedTaxi,

                    seats: selectedSeats

                })

            })

            .then(res => res.json())

            .then(data => {

                if(data.success) {

                    alert("Booking Confirmed! Check your WhatsApp.");

                    location.reload();

                }

            });

        }



        function showSearch() {

            document.getElementById('seat-view').style.display = 'none';

            document.getElementById('results-view').style.display = 'block';

        }

    </script>

</body>

</html>
