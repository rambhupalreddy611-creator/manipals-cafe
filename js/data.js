/**
 * Kaveri Tiffin & Filter Coffee — South Indian Café Prototype Store
 * Uses localStorage + BroadcastChannel for live cross-tab synchronization.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'manipals_cafe_state_v2';
  const CHANNEL_NAME = 'kaveri_tiffin_cafe_sync';

  const DEFAULT_CAFE = {
    name: 'Manipals Cafe',
    tagline: 'Fresh tiffin, banana-leaf meals & brass-tumbler filter coffee',
    taxRate: 0.05,            // 5% GST/sales tax
    serviceChargeRate: 0.04,  // 4% dine-in table service
    currency: '₹',
    qrOrderingPaused: false,
    prepTimeEstimate: '12–15 mins',
    pickupInstructions: 'Collect takeaway & pickup orders at the Brass Pickup Counter near the main entrance.',
  };

  const CATEGORIES = [
    'Breakfast & Tiffin',
    'Meals & Rice',
    'Snacks',
    'Drinks & Sweets',
  ];

  const DIETARY_LABELS = ['Vegetarian', 'Vegan', 'Gluten-Free'];
  const SPICE_LEVELS = ['None', 'Mild', 'Medium', 'Spicy'];
  const ORDER_STATUSES = ['Received', 'Preparing', 'Ready for pickup', 'Completed'];

  function createInitialState() {
    const now = Date.now();
    const minsAgo = (m) => new Date(now - m * 60000).toISOString();
    const hoursAgo = (h) => new Date(now - h * 3600000).toISOString();

    return {
      cafe: { ...DEFAULT_CAFE },
      categories: [...CATEGORIES],
      menu: [
        // BREAKFAST & TIFFIN
        {
          id: 'si1',
          name: 'Idli with Sambar & Chutneys',
          category: 'Breakfast & Tiffin',
          price: 90,
          description: 'Three pillowy steamed rice-lentil cakes served with hot drumstick sambar, coconut, and tomato chutneys.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Vegan', 'Gluten-Free'],
          spice: 'Mild',
          allergens: 'Mustard (in tempering)',
          available: true,
          popular: true,
          options: [
            { name: 'Chutney Preference', choices: ['All Chutneys', 'Extra Coconut Chutney', 'Spicy Red Chutney'] },
            { name: 'Ghee Topping', choices: ['Standard (Vegan)', 'Pure Cow Ghee (+₹20)'] },
          ],
        },
        {
          id: 'si2',
          name: 'Medu Vada',
          category: 'Breakfast & Tiffin',
          price: 85,
          description: 'Two crisp, golden-fried urad dal doughnuts spiced with black pepper, curry leaves, and ginger.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Vegan', 'Gluten-Free'],
          spice: 'Mild',
          allergens: 'None',
          available: true,
          popular: true,
          options: [
            { name: 'Serving Style', choices: ['With Sambar & Chutney', 'Dipped in Sambar', 'Curd Vada (+₹25)'] },
          ],
        },
        {
          id: 'si3',
          name: 'Masala Dosa',
          category: 'Breakfast & Tiffin',
          price: 135,
          description: 'Crisp fermented rice-lentil crepe stuffed with turmeric-spiced potato masala, served with sambar & chutneys.',
          image: 'assets/masala-dosa.jpg',
          dietary: ['Vegetarian', 'Gluten-Free'],
          spice: 'Medium',
          allergens: 'Dairy (optional ghee), Mustard',
          available: true,
          popular: true,
          options: [
            { name: 'Dosa Filling', choices: ['Classic Potato Masala', 'Mysore Red Chutney & Masala (+₹20)', 'Paneer Bhurji (+₹40)'] },
            { name: 'Roast Style', choices: ['Ghee Roast', 'Oil Roast (Vegan)'] },
            { name: 'Chutney', choices: ['Coconut & Tomato', 'Extra Coconut Chutney'] },
          ],
        },
        {
          id: 'si4',
          name: 'Plain Dosa',
          category: 'Breakfast & Tiffin',
          price: 100,
          description: 'Golden, paper-thin fermented dosa roasted to a crisp finish with sambar and trio of chutneys.',
          image: 'assets/masala-dosa.jpg',
          dietary: ['Vegetarian', 'Vegan', 'Gluten-Free'],
          spice: 'Mild',
          allergens: 'Mustard',
          available: true,
          popular: false,
          options: [
            { name: 'Roast Style', choices: ['Oil Roast (Vegan)', 'Ghee Roast (+₹20)'] },
            { name: 'Chutney', choices: ['Standard Trio', 'Extra Sambar'] },
          ],
        },
        {
          id: 'si5',
          name: 'Rava Dosa',
          category: 'Breakfast & Tiffin',
          price: 130,
          description: 'Lacy, crisp semolina and rice-flour crepe studded with cumin, peppercorns, and curry leaves.',
          image: 'assets/masala-dosa.jpg',
          dietary: ['Vegetarian'],
          spice: 'Mild',
          allergens: 'Gluten (Semolina), Cashews (optional)',
          available: true,
          popular: false,
          options: [
            { name: 'Add-ons', choices: ['Classic Onion', 'Onion & Roasted Cashews (+₹25)'] },
          ],
        },
        {
          id: 'si6',
          name: 'Onion Uttapam',
          category: 'Breakfast & Tiffin',
          price: 125,
          description: 'Thick, savory rice-lentil pancake topped with caramelized onions, green chilies, and fresh coriander.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Vegan', 'Gluten-Free'],
          spice: 'Medium',
          allergens: 'Mustard',
          available: true,
          popular: false,
          options: [
            { name: 'Spice', choices: ['Medium (With Green Chili)', 'Mild (No Chili)'] },
            { name: 'Chutney', choices: ['Coconut & Mint', 'Extra Tomato Chutney'] },
          ],
        },
        {
          id: 'si7',
          name: 'Ven Pongal',
          category: 'Breakfast & Tiffin',
          price: 110,
          description: 'Comforting slow-cooked rice and moong dal tempered with crushed black pepper, cumin, ginger, and cashews.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Gluten-Free'],
          spice: 'Mild',
          allergens: 'Dairy (Ghee), Tree Nuts (Cashews)',
          available: true,
          popular: false,
          options: [
            { name: 'Ghee', choices: ['Standard Ghee', 'Extra Cashew Ghee (+₹25)'] },
          ],
        },
        {
          id: 'si8',
          name: 'Poori with Potato Masala',
          category: 'Breakfast & Tiffin',
          price: 120,
          description: 'Three puffed whole-wheat pooris paired with comforting turmeric potato-onion bhaji.',
          image: 'assets/masala-dosa.jpg',
          dietary: ['Vegetarian', 'Vegan'],
          spice: 'Mild',
          allergens: 'Gluten (Wheat)',
          available: true,
          popular: false,
          options: [
            { name: 'Spice Level', choices: ['Mild', 'Medium'] },
          ],
        },

        // MEALS & RICE
        {
          id: 'si9',
          name: 'South Indian Vegetarian Meals',
          category: 'Meals & Rice',
          price: 210,
          description: 'Traditional banana-leaf thali with steamed rice, sambar, rasam, kootu, poriyal, curd, pickle, papadam & sweet.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian'],
          spice: 'Medium',
          allergens: 'Dairy (Curd/Ghee), Mustard',
          available: true,
          popular: true,
          options: [
            { name: 'Rice Choice', choices: ['Sona Masoori White Rice', 'Red Matta Rice (+₹15)'] },
            { name: 'Extras', choices: ['Standard Thali', 'Extra Papadam & Ghee (+₹20)'] },
          ],
        },
        {
          id: 'si10',
          name: 'Lemon Rice (Chitranna)',
          category: 'Meals & Rice',
          price: 115,
          description: 'Fragrant rice tossed with fresh lemon juice, turmeric, roasted peanuts, chana dal, and curry leaves.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Vegan', 'Gluten-Free'],
          spice: 'Mild',
          allergens: 'Peanuts, Mustard',
          available: true,
          popular: false,
          options: [],
        },
        {
          id: 'si11',
          name: 'Tamarind Rice (Puliyogare)',
          category: 'Meals & Rice',
          price: 120,
          description: 'Tangy, spiced tamarind-jaggery rice tempered with sesame, roasted peanuts, and dried red chilies.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Vegan', 'Gluten-Free'],
          spice: 'Medium',
          allergens: 'Peanuts, Sesame, Mustard',
          available: true,
          popular: false,
          options: [],
        },
        {
          id: 'si12',
          name: 'Curd Rice (Thayir Sadam)',
          category: 'Meals & Rice',
          price: 105,
          description: 'Cool, creamy yogurt rice garnished with pomegranate seeds, grated cucumber, and mustard-curry leaf tempering.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Gluten-Free'],
          spice: 'None',
          allergens: 'Dairy, Mustard',
          available: true,
          popular: false,
          options: [],
        },
        {
          id: 'si13',
          name: 'Bisibele Bath',
          category: 'Meals & Rice',
          price: 145,
          description: 'Hearty Karnataka-style spiced rice, toor dal, and mixed vegetables finished with aromatic ghee and boondi.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Gluten-Free'],
          spice: 'Medium',
          allergens: 'Dairy (Ghee), Cashews',
          available: true,
          popular: false,
          options: [
            { name: 'Spice Level', choices: ['Medium', 'Spicy'] },
          ],
        },
        {
          id: 'si14',
          name: 'Vegetable Biryani',
          category: 'Meals & Rice',
          price: 175,
          description: 'Aromatic Seeraga Samba rice cooked with seasonal vegetables, mint, whole spices, served with onion raita & salna.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Gluten-Free'],
          spice: 'Spicy',
          allergens: 'Dairy (Raita), Tree Nuts',
          available: true,
          popular: true,
          options: [
            { name: 'Spice Level', choices: ['Medium', 'Spicy'] },
          ],
        },

        // SNACKS
        {
          id: 'si15',
          name: 'Mysore Bonda',
          category: 'Snacks',
          price: 80,
          description: 'Crisp-outside, fluffy-inside spiced flour & yogurt dumplings served with coconut chutney.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian'],
          spice: 'Mild',
          allergens: 'Gluten, Dairy',
          available: true,
          popular: false,
          options: [],
        },
        {
          id: 'si16',
          name: 'Plantain & Chili Bajji',
          category: 'Snacks',
          price: 85,
          description: 'Golden gram-flour battered raw banana and mild green chili fritters served with tangy tamarind dip.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Vegan', 'Gluten-Free'],
          spice: 'Medium',
          allergens: 'None',
          available: true,
          popular: false,
          options: [],
        },
        {
          id: 'si17',
          name: 'Masala Sundal',
          category: 'Snacks',
          price: 75,
          description: 'Steamed chickpeas tossed with grated fresh coconut, mustard seeds, curry leaves, and raw mango.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Vegan', 'Gluten-Free'],
          spice: 'Mild',
          allergens: 'Mustard',
          available: true,
          popular: false,
          options: [],
        },
        {
          id: 'si18',
          name: 'Kuzhi Paniyaram',
          category: 'Snacks',
          price: 95,
          description: 'Seven golden, crisp-edged fermented dumplings pan-roasted in a traditional cast-iron paniyaram mould.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Vegan', 'Gluten-Free'],
          spice: 'Mild',
          allergens: 'Mustard',
          available: true,
          popular: true,
          options: [
            { name: 'Style', choices: ['Savory (Onion & Chili)', 'Sweet (Jaggery & Cardamom)'] },
          ],
        },

        // DRINKS & SWEETS
        {
          id: 'si19',
          name: 'Madras Filter Coffee',
          category: 'Drinks & Sweets',
          price: 60,
          description: 'Chikmagalur Arabica-chicory decoction poured with frothy hot milk in a traditional brass davara & tumbler.',
          image: 'assets/latte.jpg',
          dietary: ['Vegetarian', 'Gluten-Free'],
          spice: 'None',
          allergens: 'Dairy',
          available: true,
          popular: true,
          options: [
            { name: 'Sweetness', choices: ['Regular Sugar', 'Less Sugar', 'No Sugar'] },
            { name: 'Strength', choices: ['Standard Decoction', 'Strong Degree Coffee (+₹10)'] },
          ],
        },
        {
          id: 'si20',
          name: 'Masala Tea (Chai)',
          category: 'Drinks & Sweets',
          price: 55,
          description: 'Assam black tea brewed with crushed cardamom, fresh ginger, and cinnamon.',
          image: 'assets/latte.jpg',
          dietary: ['Vegetarian', 'Gluten-Free'],
          spice: 'None',
          allergens: 'Dairy',
          available: true,
          popular: false,
          options: [
            { name: 'Sweetness', choices: ['Regular Sugar', 'Less Sugar', 'Jaggery (+₹10)'] },
          ],
        },
        {
          id: 'si21',
          name: 'Spiced Buttermilk (Neer Mor)',
          category: 'Drinks & Sweets',
          price: 50,
          description: 'Refreshing churned buttermilk infused with ginger, green chili, curry leaves, and roasted cumin.',
          image: 'assets/latte.jpg',
          dietary: ['Vegetarian', 'Gluten-Free'],
          spice: 'Mild',
          allergens: 'Dairy',
          available: true,
          popular: false,
          options: [],
        },
        {
          id: 'si22',
          name: 'Paal Payasam',
          category: 'Drinks & Sweets',
          price: 95,
          description: 'Slow-simmered milk pudding with vermicelli, saffron, green cardamom, and ghee-roasted cashews.',
          image: 'assets/latte.jpg',
          dietary: ['Vegetarian'],
          spice: 'None',
          allergens: 'Dairy, Gluten, Tree Nuts (Cashews)',
          available: true,
          popular: false,
          options: [],
        },
        {
          id: 'si23',
          name: 'Ghee Mysore Pak',
          category: 'Drinks & Sweets',
          price: 90,
          description: 'Melt-in-the-mouth Karnataka classic fudge made from roasted gram flour, sugar, and pure ghee.',
          image: 'assets/idli-vada.jpg',
          dietary: ['Vegetarian', 'Gluten-Free'],
          spice: 'None',
          allergens: 'Dairy (Ghee)',
          available: false, // Demonstrates unavailable dish state
          popular: false,
          options: [],
        },
      ],

      // Separate QR locations: Storefront, Patio, Pickup Area, plus Dine-In Tables
      qrLocations: [
        { id: 'storefront', label: 'Storefront Entrance', zone: 'Outside', fixedOrderType: null, tableId: null, description: 'Scan outside to choose Dine-In, Patio, Takeaway, or Pickup.' },
        { id: 'patio', label: 'Garden Patio', zone: 'Outdoor Seating', fixedOrderType: 'Patio', tableId: 'Patio', description: 'Outdoor banana-plant courtyard seating.' },
        { id: 'pickup', label: 'Pickup Counter', zone: 'Express', fixedOrderType: 'Pickup', tableId: null, description: 'Express takeaway & self-pickup counter.' },
      ],

      tables: [
        { id: 'T1', label: 'Table 1', zone: 'Main Hall', seats: 2, status: 'Occupied' },
        { id: 'T2', label: 'Table 2', zone: 'Main Hall', seats: 2, status: 'Available' },
        { id: 'T3', label: 'Table 3', zone: 'Window', seats: 4, status: 'Occupied' },
        { id: 'T4', label: 'Table 4', zone: 'Window', seats: 4, status: 'Reserved' },
        { id: 'T5', label: 'Table 5', zone: 'Verandah', seats: 6, status: 'Available' },
        { id: 'T6', label: 'Table 6', zone: 'Verandah', seats: 4, status: 'Needs Cleaning' },
      ],

      orders: [
        {
          id: 'KVR-1041',
          sourceLocation: 'Table 1',
          orderType: 'Dine-In',
          tableId: 'T1',
          customerName: 'Ananya Rao',
          status: 'Preparing',
          paid: false,
          paymentMethod: null,
          prepEstimate: '12–15 mins',
          createdAt: minsAgo(11),
          items: [
            { menuId: 'si3', name: 'Masala Dosa', qty: 1, unitPrice: 155, options: ['Mysore Red Chutney & Masala (+₹20)', 'Ghee Roast'], notes: 'Extra crisp please' },
            { menuId: 'si19', name: 'Madras Filter Coffee', qty: 2, unitPrice: 60, options: ['Less Sugar', 'Standard Decoction'], notes: '' },
          ],
          reviewSubmitted: false,
        },
        {
          id: 'KVR-1042',
          sourceLocation: 'Garden Patio',
          orderType: 'Patio',
          tableId: 'Patio',
          customerName: 'Karthik & Meera',
          status: 'Ready for pickup',
          paid: true,
          paymentMethod: 'Demo Online UPI/Card',
          prepEstimate: '12–15 mins',
          createdAt: minsAgo(19),
          items: [
            { menuId: 'si1', name: 'Idli with Sambar & Chutneys', qty: 2, unitPrice: 90, options: ['All Chutneys', 'Standard (Vegan)'], notes: '' },
            { menuId: 'si2', name: 'Medu Vada', qty: 1, unitPrice: 85, options: ['With Sambar & Chutney'], notes: 'Serve hot' },
          ],
          reviewSubmitted: false,
        },
        {
          id: 'KVR-1043',
          sourceLocation: 'Storefront Entrance',
          orderType: 'Takeaway',
          tableId: null,
          customerName: 'Rohan Iyer',
          status: 'Received',
          paid: false,
          paymentMethod: 'Pay at Counter',
          prepEstimate: '12–15 mins',
          createdAt: minsAgo(4),
          items: [
            { menuId: 'si9', name: 'South Indian Vegetarian Meals', qty: 1, unitPrice: 210, options: ['Sona Masoori White Rice', 'Standard Thali'], notes: 'Pack sambar separately' },
          ],
          reviewSubmitted: false,
        },
        {
          id: 'KVR-1040',
          sourceLocation: 'Table 3',
          orderType: 'Dine-In',
          tableId: 'T3',
          customerName: 'Priya Subramanian',
          status: 'Completed',
          paid: true,
          paymentMethod: 'Demo Online UPI/Card',
          prepEstimate: '12–15 mins',
          createdAt: hoursAgo(1.4),
          items: [
            { menuId: 'si14', name: 'Vegetable Biryani', qty: 1, unitPrice: 175, options: ['Medium'], notes: '' },
            { menuId: 'si21', name: 'Spiced Buttermilk (Neer Mor)', qty: 1, unitPrice: 50, options: [], notes: '' },
          ],
          reviewSubmitted: true,
        },
      ],

      reservations: [
        { id: 'RES-101', guestName: 'Vikram Menon', phone: '98450-11223', partySize: 4, tableId: 'T4', dateTime: 'Today, 1:00 PM', status: 'Confirmed', notes: 'Lunch thali for 4' },
        { id: 'RES-102', guestName: 'Deepa Krishnan', phone: '98450-44556', partySize: 2, tableId: 'T2', dateTime: 'Today, 4:30 PM', status: 'Confirmed', notes: 'Evening tiffin & coffee' },
      ],

      inventory: [
        { id: 'inv1', name: 'Sona Masoori & Idli Rice', category: 'Grains', qty: 28, unit: 'kg', reorderAt: 15 },
        { id: 'inv2', name: 'Urad Dal & Toor Dal (Lentils)', category: 'Lentils', qty: 9, unit: 'kg', reorderAt: 12 },
        { id: 'inv3', name: 'Chikmagalur Filter Coffee Powder', category: 'Beverages', qty: 4, unit: 'kg', reorderAt: 6 },
        { id: 'inv4', name: 'Cold-Pressed Cooking Oil', category: 'Pantry', qty: 14, unit: 'liters', reorderAt: 8 },
        { id: 'inv5', name: 'Pure Cow Ghee', category: 'Dairy', qty: 3, unit: 'liters', reorderAt: 5 },
        { id: 'inv6', name: 'Fresh Coconuts & Curry Leaves', category: 'Produce', qty: 22, unit: 'packs', reorderAt: 10 },
      ],

      staff: [
        { id: 'st1', name: 'Lakshmi Narayanan', role: 'Owner & Head Chef', access: 'Owner (Full Access)', phone: '98450-00101', onShift: true, schedule: 'Mon–Sat · 6:30 AM – 3:00 PM' },
        { id: 'st2', name: 'Arjun Deshmukh', role: 'Tiffin & Dosa Master', access: 'Kitchen Staff', phone: '98450-00102', onShift: true, schedule: 'Tue–Sun · 6:00 AM – 2:30 PM' },
        { id: 'st3', name: 'Kavya Nair', role: 'Filter Coffee Barista', access: 'Counter & Bar', phone: '98450-00103', onShift: true, schedule: 'Mon–Fri · 7:30 AM – 4:00 PM' },
        { id: 'st4', name: 'Suresh Babu', role: 'Floor & Pickup Lead', access: 'Manager', phone: '98450-00104', onShift: true, schedule: 'Wed–Sun · 10:00 AM – 6:30 PM' },
      ],

      reviews: [
        {
          id: 'rev1',
          orderId: 'KVR-1040',
          sourceLocation: 'Table 3',
          customerName: 'Priya Subramanian',
          foodRating: 5,
          serviceRating: 5,
          comment: 'Authentic Seeraga Samba biryani and refreshing neer mor! Love the calm brass & banana-leaf vibe.',
          createdAt: hoursAgo(1.1),
        },
        {
          id: 'rev2',
          orderId: 'KVR-1036',
          sourceLocation: 'Storefront Entrance',
          customerName: 'Siddharth V.',
          foodRating: 5,
          serviceRating: 4,
          comment: 'Crispy ghee masala dosa and frothy filter coffee in a brass davara. Pickup was quick.',
          createdAt: hoursAgo(18),
        },
      ],
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.menu && parsed.orders && parsed.qrLocations) return parsed;
      }
    } catch (e) {
      console.warn('Failed to load state, using defaults.', e);
    }
    const init = createInitialState();
    saveState(init, false);
    return init;
  }

  let channel = null;
  try {
    if ('BroadcastChannel' in window) channel = new BroadcastChannel(CHANNEL_NAME);
  } catch (e) {
    channel = null;
  }

  function saveState(state, broadcast = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (broadcast && channel) channel.postMessage({ type: 'STATE_UPDATED', ts: Date.now() });
    } catch (e) {
      console.warn('Could not persist state.', e);
    }
  }

  function resetState() {
    const fresh = createInitialState();
    saveState(fresh, true);
    return fresh;
  }

  function calcOrderTotals(order, cafe = DEFAULT_CAFE) {
    const subtotal = order.items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
    const tax = +(subtotal * cafe.taxRate).toFixed(2);
    const serviceCharge = order.orderType === 'Dine-In' ? +(subtotal * cafe.serviceChargeRate).toFixed(2) : 0;
    const total = +(subtotal + tax + serviceCharge).toFixed(2);
    return { subtotal, tax, serviceCharge, total };
  }

  function formatMoney(amount, currency = '₹') {
    return `${currency}${Number(amount || 0).toFixed(0)}`;
  }

  function formatTimeAgo(isoString) {
    const diff = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 60000));
    if (diff < 1) return 'Just now';
    if (diff < 60) return `${diff}m ago`;
    const hrs = Math.floor(diff / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  function parseOptionPriceDelta(choiceStr) {
    const m = String(choiceStr).match(/\+\₹(\d+(?:\.\d+)?)/);
    return m ? parseFloat(m[1]) : 0;
  }

  global.CafeStore = {
    CATEGORIES,
    DIETARY_LABELS,
    SPICE_LEVELS,
    ORDER_STATUSES,
    loadState,
    saveState,
    resetState,
    calcOrderTotals,
    formatMoney,
    formatTimeAgo,
    parseOptionPriceDelta,
    channel,
    STORAGE_KEY,
  };
})(window);
