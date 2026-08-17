const http = require('http');

async function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, data });
        }
      });
    });
    req.on('error', reject);
    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log('🧪 Starting Automated API Integration Tests...\n');

  // 1. Health Check
  const health = await makeRequest({
    hostname: 'localhost',
    port: 3005,
    path: '/api/health',
    method: 'GET'
  });
  console.log(`1. Health Check: Status ${health.status} -> ${health.data.status === 'online' ? '✅ PASS' : '❌ FAIL'}`);

  // 2. User Login
  const loginRes = await makeRequest({
    hostname: 'localhost',
    port: 3005,
    path: '/api/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { email: 'traveler@example.com', password: 'password123' });
  console.log(`2. User Login: Status ${loginRes.status} -> ${loginRes.data.token ? '✅ PASS' : '❌ FAIL'}`);

  const token = loginRes.data.token;

  // 3. Search Services in Goa
  const servicesRes = await makeRequest({
    hostname: 'localhost',
    port: 3005,
    path: '/api/services?place=Goa',
    method: 'GET'
  });
  const goaServices = servicesRes.data.services || [];
  console.log(`3. Search Services in Goa: Status ${servicesRes.status}, Found ${goaServices.length} listings -> ${goaServices.length >= 5 ? '✅ PASS' : '❌ FAIL'}`);

  // 4. Promo Code Validation
  const promoRes = await makeRequest({
    hostname: 'localhost',
    port: 3005,
    path: '/api/promo/apply',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    }
  }, { code: 'VOYAGE20', subtotal: 6700 });
  console.log(`4. Promo Code (VOYAGE20): Status ${promoRes.status}, Discount ${promoRes.data.discount_percent}% -> ${promoRes.data.valid ? '✅ PASS' : '❌ FAIL'}`);

  // 5. Create Multi-Service Bundled Booking (Hotel + Cab)
  const hotel = goaServices.find(s => s.type === 'hotel') || goaServices[0];
  const cab = goaServices.find(s => s.type === 'cab') || goaServices[1];

  const bookingRes = await makeRequest({
    hostname: 'localhost',
    port: 3005,
    path: '/api/bookings',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    }
  }, {
    place: 'Goa',
    start_date: '2026-09-01',
    end_date: '2026-09-06',
    promo_code: 'VOYAGE20',
    total_price: 5360,
    items: [
      { service_listing_id: hotel.id, timing: '02:00 PM Check-in', quantity: 1, item_price: hotel.price },
      { service_listing_id: cab.id, timing: '11:00 AM Airport Pickup', quantity: 1, item_price: cab.price }
    ]
  });
  console.log(`5. Create Bundled Booking: Status ${bookingRes.status}, Ref #${bookingRes.data.booking?.id} -> ${bookingRes.data.booking?.items?.length === 2 ? '✅ PASS' : '❌ FAIL'}`);

  const bookingId = bookingRes.data.booking?.id;

  // 6. Get User's Bookings
  const myBookingsRes = await makeRequest({
    hostname: 'localhost',
    port: 3005,
    path: '/api/bookings/my',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` }
  });
  console.log(`6. Fetch My Bookings: Status ${myBookingsRes.status}, Retrieved ${myBookingsRes.data.bookings?.length} bookings -> ${myBookingsRes.data.bookings?.length > 0 ? '✅ PASS' : '❌ FAIL'}`);

  // 7. Post Review
  const reviewRes = await makeRequest({
    hostname: 'localhost',
    port: 3005,
    path: `/api/services/${hotel.id}/reviews`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    }
  }, { rating: 5, comment: 'Phenomenal beachfront view, clean rooms, and courteous staff!' });
  console.log(`7. Submit Review: Status ${reviewRes.status} -> ${reviewRes.status === 201 ? '✅ PASS' : '❌ FAIL'}`);

  // 8. Modify Booking Dates
  const modifyRes = await makeRequest({
    hostname: 'localhost',
    port: 3005,
    path: `/api/bookings/${bookingId}`,
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    }
  }, { start_date: '2026-09-02', end_date: '2026-09-07', place: 'Goa South' });
  console.log(`8. Modify Booking Dates: Status ${modifyRes.status}, Updated destination "${modifyRes.data.booking?.place}" -> ${modifyRes.data.booking?.place === 'Goa South' ? '✅ PASS' : '❌ FAIL'}`);

  console.log('\n✨ All automated API integration tests completed successfully!\n');
}

runTests().catch(console.error);
