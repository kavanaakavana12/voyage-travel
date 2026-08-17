const db = require('./db');
const bcrypt = require('bcryptjs');

async function seedDatabase() {
  await db.init();
  console.log('🌱 Seeding database with initial travel listings and promo codes...');

  // 1. Seed Demo User
  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get('traveler@example.com');
  if (!existingUser) {
    const passwordHash = bcrypt.hashSync('password123', 10);
    db.prepare(`
      INSERT INTO users (name, email, password_hash, role, profile_image_url)
      VALUES (?, ?, ?, ?, ?)
    `).run('Alex Morgan', 'traveler@example.com', passwordHash, 'user', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80');
    console.log('✅ Created demo user: traveler@example.com / password123');
  }

  // 2. Clear & Seed Service Listings
  const listingCount = db.prepare('SELECT COUNT(*) as count FROM service_listings').get().count;
  if (listingCount === 0) {
    const listings = [
      // --- GOA ---
      {
        type: 'hotel',
        name: 'The Grand Azure Beachfront Resort & Spa',
        place: 'Goa',
        description: '5-star luxury seaside resort with infinity pool, private beach access, multi-cuisine dining, and sunset sea views.',
        price: 5500.00,
        available_units: 15,
        image_url: 'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'cab',
        name: 'Goa Airport & City Executive Sedan Cab',
        place: 'Goa',
        description: 'Chauffeured AC Sedan (Dzire / Etios) for seamless airport transfers and local coastal beach hopping.',
        price: 1200.00,
        available_units: 20,
        image_url: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'car',
        name: 'Mahindra Thar 4x4 Convertible Self-Drive',
        place: 'Goa',
        description: 'Open-top 4x4 rugged SUV, perfect for scenic coastal drives, beachside cruising, and offbeat trails.',
        price: 2800.00,
        available_units: 8,
        image_url: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'bus',
        name: 'Royal Sun Cruiser Multi-Axle AC Sleeper',
        place: 'Goa',
        description: 'Ultra-luxury Volvo sleeper with personal entertainment screens, charging ports, blankets, and ergonomic berths.',
        price: 1600.00,
        available_units: 32,
        image_url: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'van',
        name: 'Goa Coast Explorer 12-Seater Cruiser Van',
        place: 'Goa',
        description: 'Spacious AC Force Urbania / Tempo Traveller with reclining seats, audio system, and huge luggage bay for groups.',
        price: 4800.00,
        available_units: 6,
        image_url: 'https://images.unsplash.com/photo-1527786356703-4b100091cd2c?auto=format&fit=crop&w=1000&q=80'
      },

      // --- MANALI ---
      {
        type: 'hotel',
        name: 'Snow Valley Alpine Chalet & Pine Retreat',
        place: 'Manali',
        description: 'Cozy wooden mountain lodge overlooking snow-capped Himalayan peaks with heated rooms and private bonfire patio.',
        price: 4200.00,
        available_units: 12,
        image_url: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'bus',
        name: 'Himalayan Express Scania Semi-Sleeper AC Bus',
        place: 'Manali',
        description: 'Smooth overnight air-suspension coach connecting Delhi/Chandigarh to Manali with GPS live tracking.',
        price: 1450.00,
        available_units: 40,
        image_url: 'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'car',
        name: 'Toyota Fortuner 4WD Mountain Conqueror',
        place: 'Manali',
        description: 'High-torque 4WD SUV equipped for Solang Valley snow trails and Atal Tunnel high-altitude drives.',
        price: 4500.00,
        available_units: 5,
        image_url: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'cab',
        name: 'Manali Valley Sightseeing Taxi Cab',
        place: 'Manali',
        description: 'Reliable local hatchback/sedan taxi with experienced hill driver for Hadimba Temple, Vashisht & Mall Road.',
        price: 1100.00,
        available_units: 18,
        image_url: 'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'van',
        name: 'Rohtang Pass Panoramic 9-Seater Tourist Van',
        place: 'Manali',
        description: 'Glass-roof customized van engineered for high-altitude mountain excursions with oxygen support kit on board.',
        price: 5200.00,
        available_units: 7,
        image_url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=80'
      },

      // --- JAIPUR ---
      {
        type: 'hotel',
        name: 'Heritage Haveli Palace & Courtyard',
        place: 'Jaipur',
        description: 'Authentic 18th-century Rajputana haveli restored with royal frescoes, jharokhas, and rooftop folk performances.',
        price: 6200.00,
        available_units: 10,
        image_url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'cab',
        name: 'Pink City Royal Chauffeur Sedan Cab',
        place: 'Jaipur',
        description: 'White Honda City / Ciaz with verified chauffeur for Amer Fort, Hawa Mahal, and local bazaar tours.',
        price: 1350.00,
        available_units: 15,
        image_url: 'https://images.unsplash.com/photo-1508974239320-0a029497e820?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'car',
        name: 'Hyundai Creta Automatic Self-Drive',
        place: 'Jaipur',
        description: 'Comfortable premium compact SUV with automatic transmission and panoramic sunroof for highway cruising.',
        price: 2600.00,
        available_units: 10,
        image_url: 'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'bus',
        name: 'Rajputana Royal Gold Coach AC Sleeper',
        place: 'Jaipur',
        description: 'Direct express bus with plush single and double sleeper cabins, mineral water, and complimentary snack pack.',
        price: 1100.00,
        available_units: 30,
        image_url: 'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'van',
        name: 'Rajasthan Heritage 14-Seater Luxury Van',
        place: 'Jaipur',
        description: 'Executive group transit with captain seats, ambient lighting, USB charging for every passenger, and cooler box.',
        price: 4900.00,
        available_units: 5,
        image_url: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=1000&q=80'
      },

      // --- PARIS ---
      {
        type: 'hotel',
        name: 'Hôtel Belle Vue Eiffel Boutique',
        place: 'Paris',
        description: 'Romantic Parisian boutique hotel located in the 7th Arrondissement with balcony views of the Eiffel Tower.',
        price: 18500.00,
        available_units: 8,
        image_url: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'cab',
        name: 'Parisian Elite Airport & City Taxi Cab',
        place: 'Paris',
        description: 'Mercedes E-Class chauffeured private taxi for Charles de Gaulle / Orly airport and Seine riverfront tours.',
        price: 4200.00,
        available_units: 12,
        image_url: 'https://images.unsplash.com/photo-1550355291-bbee04a92027?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'car',
        name: 'BMW 3-Series Touring European Rental',
        place: 'Paris',
        description: 'Dynamic sports wagon with European GPS navigation, ideal for French countryside and Versailles road trips.',
        price: 7500.00,
        available_units: 6,
        image_url: 'https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'bus',
        name: 'EuroLine Trans-France Express Coach',
        place: 'Paris',
        description: 'High-speed long-distance coach with high-speed onboard WiFi, panoramic windows, and luggage handling.',
        price: 3200.00,
        available_units: 35,
        image_url: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'van',
        name: 'Paris Grand Tour Mercedes Sprinter Van',
        place: 'Paris',
        description: 'VIP 8-passenger leather interior luxury shuttle with multilingual audio tour system and chilled refreshments.',
        price: 9500.00,
        available_units: 4,
        image_url: 'https://images.unsplash.com/photo-1527786356703-4b100091cd2c?auto=format&fit=crop&w=1000&q=80'
      },

      // --- TOKYO ---
      {
        type: 'hotel',
        name: 'Shinjuku Grand Horizon Tower & Spa',
        place: 'Tokyo',
        description: 'Contemporary high-rise hotel featuring panoramic Mount Fuji views, traditional onsen baths, and teppanyaki lounge.',
        price: 14500.00,
        available_units: 14,
        image_url: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'cab',
        name: 'Tokyo JPN Taxi Hybrid Premium Cab',
        place: 'Tokyo',
        description: 'Ultra-quiet electric sliding-door Japanese taxi with spacious headroom, contactless pay, and English navigation.',
        price: 3100.00,
        available_units: 25,
        image_url: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'car',
        name: 'Nissan GT-R & Skyline JDM Sport Car',
        place: 'Tokyo',
        description: 'Iconic twin-turbo sports performance car ready for Wangan expressway and scenic Hakone pass driving.',
        price: 9800.00,
        available_units: 4,
        image_url: 'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'bus',
        name: 'Willer Express Premium Grand Bus',
        place: 'Tokyo',
        description: 'Futuristic cocoon-seat highway coach with individual privacy canopies and zero-gravity reclining seats.',
        price: 2900.00,
        available_units: 28,
        image_url: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1000&q=80'
      },
      {
        type: 'van',
        name: 'Toyota Alphard Executive Lounge VIP Van',
        place: 'Tokyo',
        description: 'First-class ottoman seating, acoustic isolation, mood lighting, and privacy blinds for luxury group touring.',
        price: 8800.00,
        available_units: 6,
        image_url: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=1000&q=80'
      }
    ];

    const insertStmt = db.prepare(`
      INSERT INTO service_listings (type, name, place, description, price, available_units, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of listings) {
      insertStmt.run(item.type, item.name, item.place, item.description, item.price, item.available_units, item.image_url);
    }
    console.log(`✅ Seeded ${listings.length} multi-service listings.`);
  }

  // 3. Seed Promo Codes
  const promoCount = db.prepare('SELECT COUNT(*) as count FROM promo_codes').get().count;
  if (promoCount === 0) {
    const promoCodes = [
      { code: 'VOYAGE20', discount_percent: 20, max_uses: 100, times_used: 0, expires_at: '2027-12-31' },
      { code: 'WANDER50', discount_percent: 50, max_uses: 10, times_used: 0, expires_at: '2027-12-31' },
      { code: 'EXPLORE10', discount_percent: 10, max_uses: 500, times_used: 0, expires_at: '2027-12-31' },
      { code: 'SUMMERFREE', discount_percent: 100, max_uses: 1, times_used: 0, expires_at: '2027-12-31' }
    ];

    const insertPromo = db.prepare(`
      INSERT INTO promo_codes (code, discount_percent, max_uses, times_used, expires_at)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const code of promoCodes) {
      insertPromo.run(code.code, code.discount_percent, code.max_uses, code.times_used, code.expires_at);
    }
    console.log(`✅ Seeded ${promoCodes.length} promo codes.`);
  }

  // 4. Seed sample reviews
  const reviewCount = db.prepare('SELECT COUNT(*) as count FROM reviews').get().count;
  if (reviewCount === 0) {
    const user = db.prepare('SELECT id FROM users LIMIT 1').get();
    const service = db.prepare('SELECT id FROM service_listings LIMIT 1').get();
    if (user && service) {
      db.prepare(`
        INSERT INTO reviews (user_id, service_listing_id, comment, rating)
        VALUES (?, ?, ?, ?)
      `).run(user.id, service.id, 'Unbelievable ocean view and wonderful hospitality! Highly recommended for families.', 5);
      console.log('✅ Seeded initial service reviews.');
    }
  }

  console.log('✨ Database seeding complete.');
}

if (require.main === module) {
  seedDatabase().catch(console.error);
}

module.exports = seedDatabase;
