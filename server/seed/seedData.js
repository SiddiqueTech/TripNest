function addDaysIso(days) {
  const now = new Date();
  const utc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days));
  return utc.toISOString().slice(0, 10);
}

export const makeDepartureDates = () => [12, 26, 40, 61, 85].map((n) => addDaysIso(n));

const img = (name) => `/images/${name}.jpg`;

export const seedCategories = [
  { name: "Mountains", slug: "mountains", description: "High peaks, valleys, lakes, and scenic mountain passes.", active: true },
  { name: "Beach", slug: "beach", description: "Tropical islands, lagoons, and relaxing coastal escapes.", active: true },
  { name: "City", slug: "city", description: "Iconic skylines, bazaars, food walks, and urban landmarks.", active: true },
  { name: "Culture", slug: "culture", description: "Historic forts, heritage sites, and local artisan traditions.", active: true },
  { name: "Adventure", slug: "adventure", description: "Camping, desert safaris, and active outdoor expeditions.", active: true },
];

export const seedDestinations = [
  {
    slug: "hunza",
    name: "Hunza",
    country: "Gilgit-Baltistan, Pakistan",
    description:
      "A high mountain valley of apricot orchards, ancient forts and snow peaks. Hunza is known for the turquoise Attabad Lake, the Passu Cones and warm local hospitality.",
    image: img("hunza"),
    gallery: [img("hunza"), img("skardu"), img("murree")],
    attractions: ["Attabad Lake", "Baltit Fort", "Altit Fort", "Passu Cones", "Khunjerab Pass"],
    bestTime: "April to October",
    active: true,
  },
  {
    slug: "skardu",
    name: "Skardu",
    country: "Gilgit-Baltistan, Pakistan",
    description:
      "The gateway to some of the world's tallest peaks. Skardu offers clear alpine lakes, high plateaus and a cold desert surrounded by mountains.",
    image: img("skardu"),
    gallery: [img("skardu"), img("hunza"), img("switzerland")],
    attractions: ["Shangrila Resort Lake", "Deosai National Park", "Shigar Fort", "Upper Kachura Lake", "Cold Desert"],
    bestTime: "May to September",
    active: true,
  },
  {
    slug: "bali",
    name: "Bali",
    country: "Indonesia",
    description:
      "A tropical island of rice terraces, surf beaches and sea temples. Bali mixes relaxed beach days with art, food and spiritual culture.",
    image: img("bali"),
    gallery: [img("bali"), img("maldives"), img("istanbul")],
    attractions: ["Ubud Rice Terraces", "Tanah Lot Temple", "Uluwatu Temple", "Nusa Penida", "Seminyak Beach"],
    bestTime: "April to October (dry season)",
    active: true,
  },
  {
    slug: "dubai",
    name: "Dubai",
    country: "United Arab Emirates",
    description:
      "A modern desert city of record-breaking towers, large malls and evening desert safaris. Easy to explore and good for families.",
    image: img("dubai"),
    gallery: [img("dubai"), img("istanbul"), img("maldives")],
    attractions: ["Burj Khalifa", "Dubai Mall and Fountain", "Desert Safari", "Palm Jumeirah", "Dubai Marina"],
    bestTime: "November to March",
    active: true,
  },
  {
    slug: "switzerland",
    name: "Switzerland",
    country: "Switzerland",
    description:
      "Alpine villages, crystal-clear lakes and scenic train rides. Switzerland is perfect for travellers who love fresh air and big mountain views.",
    image: img("switzerland"),
    gallery: [img("switzerland"), img("hunza"), img("skardu")],
    attractions: ["Interlaken", "Jungfraujoch", "Lucerne and Chapel Bridge", "Zermatt and the Matterhorn", "Lake Geneva"],
    bestTime: "June to September for hiking, December to March for snow",
    active: true,
  },
  {
    slug: "istanbul",
    name: "Istanbul",
    country: "Turkey",
    description:
      "A city on two continents where Byzantine and Ottoman history meet busy bazaars, Bosphorus ferries and great food.",
    image: img("istanbul"),
    gallery: [img("istanbul"), img("dubai"), img("bali")],
    attractions: ["Hagia Sophia", "Blue Mosque", "Topkapi Palace", "Grand Bazaar", "Bosphorus Cruise"],
    bestTime: "April to May and September to November",
    active: true,
  },
  {
    slug: "murree",
    name: "Murree",
    country: "Punjab, Pakistan",
    description:
      "The closest hill station to Islamabad, with pine forests, cool weather and winter snow. A good short break for families and friends.",
    image: img("murree"),
    gallery: [img("murree"), img("hunza"), img("skardu")],
    attractions: ["Mall Road", "Patriata (New Murree)", "Pindi Point", "Nathia Gali", "Ayubia National Park"],
    bestTime: "March to June, and December to February for snow",
    active: true,
  },
  {
    slug: "maldives",
    name: "Maldives",
    country: "Maldives",
    description:
      "Turquoise lagoons, white sand and overwater villas. The Maldives is made for slow, relaxing island holidays and snorkelling.",
    image: img("maldives"),
    gallery: [img("maldives"), img("bali"), img("dubai")],
    attractions: ["Male Atoll", "House Reef Snorkelling", "Sandbank Picnic", "Dolphin Cruise", "Overwater Villas"],
    bestTime: "November to April",
    active: true,
  },
];

const domesticInc = ["Hotel stay on twin sharing", "Daily breakfast", "Private vehicle with driver", "Local tour guide", "All sightseeing in the itinerary"];
const intlInc = ["Hotel stay on twin sharing", "Daily breakfast", "Airport transfers", "Local tour guide", "All sightseeing in the itinerary"];
const domesticExc = ["Lunch and dinner unless mentioned", "Personal expenses", "Entry tickets not listed", "Travel insurance"];
const intlExc = ["International flights", "Visa fees", "Lunch and dinner unless mentioned", "Personal expenses", "Travel insurance"];

const t = (o) => ({
  active: true,
  featured: false,
  international: false,
  isSample: true,
  inclusions: o.international ? intlInc : domesticInc,
  exclusions: o.international ? intlExc : domesticExc,
  ...o,
});

export const seedTours = [
  t({
    slug: "hunza-valley", title: "Hunza Valley", destinationSlug: "hunza", category: "Mountains",
    price: 45000, days: 5, capacity: 20, featured: true, image: img("hunza"),
    gallery: [img("hunza"), img("skardu"), img("murree")],
    shortDescription: "Lakes, forts and giant peaks in the heart of Gilgit-Baltistan.",
    description: "Explore the beautiful Hunza Valley, surrounded by majestic mountains, peaceful lakes and stunning landscapes. This five-day trip covers the main sights at a relaxed pace, with time for local food, photography and short walks.",
    itinerary: [
      { day: "Day 1", title: "Arrive in Gilgit", details: "Pick-up, check-in and an evening walk by the river." },
      { day: "Day 2", title: "Karimabad and Baltit Fort", details: "Drive to Karimabad, visit Baltit Fort and watch sunset from Eagle's Nest." },
      { day: "Day 3", title: "Attabad Lake and Passu", details: "Boat ride on Attabad Lake, then view the Passu Cones and Hussaini Suspension Bridge." },
      { day: "Day 4–5", title: "Altit and return", details: "Visit Altit Fort and local bazaar, then drive back with a final stop for souvenirs." },
    ],
  }),
  t({
    slug: "skardu-adventure", title: "Skardu Adventure", destinationSlug: "skardu", category: "Mountains",
    price: 55000, days: 6, capacity: 16, featured: true, image: img("skardu"),
    gallery: [img("skardu"), img("hunza"), img("switzerland")],
    shortDescription: "Alpine lakes, Shigar Fort and a cold desert at the foot of K2 country.",
    description: "Discover the breathtaking beauty of Skardu with its lakes, mountains and unforgettable views. The tour mixes easy sightseeing with scenic drives through the Indus valley.",
    itinerary: [
      { day: "Day 1", title: "Arrival and Shangrila", details: "Reach Skardu and visit Shangrila Resort Lake." },
      { day: "Day 2", title: "Upper Kachura Lake", details: "Short hike and lakeside lunch at Upper Kachura." },
      { day: "Day 3", title: "Shigar Valley", details: "Visit Shigar Fort and the local handicraft shops." },
      { day: "Day 4–6", title: "Cold Desert and departure", details: "Jeep ride at Katpana Cold Desert, then travel back." },
    ],
  }),
  t({
    slug: "bali-escape", title: "Bali Escape", destinationSlug: "bali", category: "Beach",
    price: 180000, days: 7, capacity: 12, featured: true, international: true, image: img("bali"),
    gallery: [img("bali"), img("maldives"), img("istanbul")],
    shortDescription: "Rice terraces, sea temples and beach days on the Island of the Gods.",
    description: "Enjoy tropical beaches, green rice terraces and the peaceful atmosphere of Bali. The plan balances culture in Ubud with beach time in Seminyak and a day trip to Nusa Penida.",
    itinerary: [
      { day: "Day 1", title: "Arrival in Denpasar", details: "Airport transfer to your hotel in Seminyak." },
      { day: "Day 2–3", title: "Ubud culture", details: "Rice terraces, monkey forest and a traditional dance evening." },
      { day: "Day 4", title: "Nusa Penida day trip", details: "Fast boat to Nusa Penida for cliffs and beaches." },
      { day: "Day 5–7", title: "Beach and Uluwatu", details: "Free beach time and sunset at Uluwatu Temple before departure." },
    ],
  }),
  t({
    slug: "dubai-experience", title: "Dubai Experience", destinationSlug: "dubai", category: "City",
    price: 220000, days: 5, capacity: 15, featured: true, international: true, image: img("dubai"),
    gallery: [img("dubai"), img("istanbul"), img("maldives")],
    shortDescription: "Skyscrapers, malls and an evening desert safari.",
    description: "Experience modern architecture, famous attractions and exciting city life in Dubai. A balanced five-day plan with city tours, shopping time and a desert evening.",
    itinerary: [
      { day: "Day 1", title: "Arrival", details: "Airport pick-up and hotel check-in." },
      { day: "Day 2", title: "City tour", details: "Burj Khalifa, Dubai Mall and the evening fountain show." },
      { day: "Day 3", title: "Desert safari", details: "Dune drive, camp dinner and cultural show." },
      { day: "Day 4–5", title: "Palm Jumeirah and Marina", details: "Waterfront walks, free time and departure." },
    ],
  }),
  t({
    slug: "swiss-alps-tour", title: "Swiss Alps Tour", destinationSlug: "switzerland", category: "Mountains",
    price: 450000, days: 8, capacity: 10, international: true, image: img("switzerland"),
    gallery: [img("switzerland"), img("hunza"), img("skardu")],
    shortDescription: "Alpine villages, mountain trains and Lake Lucerne.",
    description: "Explore beautiful alpine villages, crystal-clear lakes and the magnificent Swiss Alps. Travel by scenic train between Lucerne, Interlaken and Zermatt.",
    itinerary: [
      { day: "Day 1–2", title: "Zurich and Lucerne", details: "Arrive, then explore Chapel Bridge and Lake Lucerne." },
      { day: "Day 3–4", title: "Interlaken", details: "Lake cruise and a day trip to Jungfraujoch." },
      { day: "Day 5–6", title: "Zermatt", details: "Mountain railway and Matterhorn viewpoints." },
      { day: "Day 7–8", title: "Lake Geneva and departure", details: "Relaxed day in Montreux before flying home." },
    ],
  }),
  t({
    slug: "istanbul-discovery", title: "Istanbul Discovery", destinationSlug: "istanbul", category: "City",
    price: 200000, days: 6, capacity: 14, international: true, image: img("istanbul"),
    gallery: [img("istanbul"), img("dubai"), img("bali")],
    shortDescription: "Mosques, palaces and bazaars across two continents.",
    description: "Discover Istanbul's history, architecture, famous landmarks and local culture, including a Bosphorus cruise between Europe and Asia.",
    itinerary: [
      { day: "Day 1", title: "Arrival", details: "Transfer to the hotel in Sultanahmet." },
      { day: "Day 2", title: "Old City", details: "Hagia Sophia, Blue Mosque and Topkapi Palace." },
      { day: "Day 3", title: "Bazaars and food walk", details: "Grand Bazaar, Spice Bazaar and a guided food tasting." },
      { day: "Day 4–6", title: "Bosphorus and free time", details: "Bosphorus cruise, free time and departure." },
    ],
  }),
  t({
    slug: "murree-weekend", title: "Murree Weekend", destinationSlug: "murree", category: "Mountains",
    price: 25000, days: 3, capacity: 25, image: img("murree"),
    gallery: [img("murree"), img("hunza"), img("skardu")],
    shortDescription: "A relaxing hill-station break close to Islamabad.",
    description: "Enjoy a relaxing mountain getaway with beautiful green hills and cool weather. Ideal for a short break with family or friends.",
    itinerary: [
      { day: "Day 1", title: "Drive to Murree", details: "Check in and walk along Mall Road." },
      { day: "Day 2", title: "Patriata and Nathia Gali", details: "Chairlift at Patriata, then pine-forest views at Nathia Gali." },
      { day: "Day 3", title: "Pindi Point and return", details: "Morning at Pindi Point and drive back." },
    ],
  }),
  t({
    slug: "maldives-paradise", title: "Maldives Paradise", destinationSlug: "maldives", category: "Beach",
    price: 350000, days: 7, capacity: 8, featured: true, international: true, image: img("maldives"),
    gallery: [img("maldives"), img("bali"), img("dubai")],
    shortDescription: "Lagoons, snorkelling and quiet island time.",
    description: "Experience turquoise waters, beautiful beaches and a peaceful tropical escape. Stay on a resort island with snorkelling and a sandbank picnic.",
    itinerary: [
      { day: "Day 1", title: "Arrival and speedboat", details: "Speedboat transfer to your resort island." },
      { day: "Day 2–4", title: "Island days", details: "House reef snorkelling, kayaking and beach time." },
      { day: "Day 5", title: "Dolphin cruise and sandbank picnic", details: "Sunset dolphin cruise and picnic on a sandbank." },
      { day: "Day 6–7", title: "Relax and depart", details: "Spa or beach time before the return transfer." },
    ],
  }),
  t({
    slug: "hunza-cultural-heritage", title: "Hunza Cultural Heritage", destinationSlug: "hunza", category: "Culture",
    price: 32000, days: 3, capacity: 15, featured: true, image: img("hunza"),
    gallery: [img("hunza"), img("murree"), img("skardu")],
    shortDescription: "Forts, local food and village life in three easy days.",
    description: "A short culture-focused trip to Karimabad, Baltit and Altit with a local food session and time with artisans.",
    itinerary: [
      { day: "Day 1", title: "Karimabad", details: "Walk through the old bazaar and meet local artisans." },
      { day: "Day 2", title: "Baltit and Altit forts", details: "Guided visits with a local historian." },
      { day: "Day 3", title: "Cooking session and return", details: "Traditional Hunza lunch before departure." },
    ],
  }),
  t({
    slug: "deosai-camping", title: "Deosai Camping Trip", destinationSlug: "skardu", category: "Adventure",
    price: 48000, days: 4, capacity: 12, image: img("skardu"),
    gallery: [img("skardu"), img("switzerland"), img("hunza")],
    shortDescription: "Camp on the Roof of the World at Deosai National Park.",
    description: "A four-day camping trip across the high Deosai plains with stargazing, short hikes and wildlife spotting.",
    itinerary: [
      { day: "Day 1", title: "Skardu to Sheosar Lake", details: "Jeep drive to Deosai and set up camp." },
      { day: "Day 2", title: "Plains hike", details: "Guided hike and wildlife spotting." },
      { day: "Day 3–4", title: "Return via Kachura", details: "Pack up and drive back with a lake stop." },
    ],
  }),
  t({
    slug: "bali-honeymoon-retreat", title: "Bali Honeymoon Retreat", destinationSlug: "bali", category: "Beach",
    price: 210000, days: 6, capacity: 6, international: true, image: img("bali"),
    gallery: [img("bali"), img("maldives"), img("istanbul")],
    shortDescription: "Private villa, spa time and sunset dinners for two.",
    description: "A slower, couple-friendly Bali plan with a private pool villa, a spa session and a sunset dinner on the beach.",
    itinerary: [
      { day: "Day 1", title: "Arrival at your villa", details: "Private transfer and welcome drink." },
      { day: "Day 2–3", title: "Ubud and spa", details: "Rice terraces, a couples' spa session and a cooking class." },
      { day: "Day 4–6", title: "Beach and sunset dinner", details: "Free beach time and a sunset dinner before departure." },
    ],
  }),
  t({
    slug: "dubai-desert-weekender", title: "Dubai Desert Weekender", destinationSlug: "dubai", category: "Adventure",
    price: 130000, days: 3, capacity: 12, international: true, image: img("dubai"),
    gallery: [img("dubai"), img("maldives"), img("istanbul")],
    shortDescription: "A short break with dune bashing and a night in the desert.",
    description: "A three-day trip built around the desert: dune drive, camel ride, camp dinner and a quick city tour.",
    itinerary: [
      { day: "Day 1", title: "Arrival and city views", details: "Check in and visit Burj Khalifa at sunset." },
      { day: "Day 2", title: "Desert camp", details: "Dune drive, camel ride and an overnight camp." },
      { day: "Day 3", title: "Marina and departure", details: "Morning walk at Dubai Marina, then departure." },
    ],
  }),
];

export const seedReviews = [
  ["hunza-valley", "Ayesha K.", 5, "Beautiful scenery and a very well organised trip. The guide knew every viewpoint."],
  ["hunza-valley", "Bilal R.", 5, "Attabad Lake was the highlight. Hotels were clean and the drive was comfortable."],
  ["skardu-adventure", "Hamza S.", 4, "Great views at Upper Kachura. A bit more free time would have been nice."],
  ["skardu-adventure", "Sana M.", 5, "Shigar Fort and the cold desert were unforgettable."],
  ["bali-escape", "Maryam F.", 5, "Ubud was lovely and the Nusa Penida day trip was well planned."],
  ["dubai-experience", "Usman T.", 4, "The desert safari was fun and the hotel location was good."],
  ["swiss-alps-tour", "Hira A.", 5, "Scenic trains and easy transfers. Worth every rupee."],
  ["istanbul-discovery", "Zain H.", 5, "The food walk and the Bosphorus cruise were my favourites."],
  ["murree-weekend", "Nida P.", 4, "A perfect short break. Weather was cool and the hotel had a great view."],
  ["maldives-paradise", "Faisal Q.", 5, "Calm, clean and very relaxing. Snorkelling at the house reef was amazing."],
].map(([tourSlug, userName, rating, comment], i) => ({
  sampleKey: `r-sample-${i + 1}`,
  tourSlug,
  userName,
  rating,
  comment,
  status: "approved",
  isSample: true,
}));

export const seedSettings = {
  key: "default",
  siteName: "TripNest",
  tagline: "Discover amazing destinations and make unforgettable travel memories.",
  contactEmail: "info@tripnest.example",
  contactPhone: "+92 300 0000000",
  address: "Placeholder address, Pakistan",
  facebook: "https://facebook.com",
  instagram: "https://instagram.com",
  x: "https://x.com",
};

export function getDemoBookingTemplates(dates) {
  return [
    { bookingReference: "TN-DEMO01", tourSlug: "hunza-valley", travelDate: addDaysIso(-20), travelerCount: 2, status: "Completed" },
    { bookingReference: "TN-DEMO02", tourSlug: "skardu-adventure", travelDate: dates[0], travelerCount: 3, status: "Confirmed" },
    { bookingReference: "TN-DEMO03", tourSlug: "murree-weekend", travelDate: dates[1], travelerCount: 2, status: "Pending" },
  ];
}
