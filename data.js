// --- data.js ---
// Shared translations, pickup labels, pricing and booking controls.

const translations = {
    'en': {
        'nav-fleet': 'Our Fleet', 'nav-why': 'Why Choose Us', 'nav-reviews': 'Reviews', 'nav-contact': 'Contact', 'nav-faq': 'FAQ',
        'h1-hero': 'Explore Morocco. Drive Quality.', 'p-hero': 'Premium cars available across all major Moroccan cities.',
        'h2-reservation': 'Quick Reservation', 'label-pickup-city': 'Pick-up City or Airport', 'label-pickup-date': 'Pick-up Date',
        'label-return-date': 'Return Date', 'btn-search': 'Search Cars', 'h2-fleet': 'Our Fleet', 'car-day': '/ day', 
        'btn-view-all': 'View All Cars', 
        'h2-promise': 'The Black Iris Promise', 'pickup-title': 'Effortless Pickup',
        'pickup-desc': 'Fast service at all major Moroccan airports.', 'insured-title': 'Insured & Ready',
        'insured-desc': 'Comprehensive insurance included for peace of mind.', 'support-title': '24/7 Local Support',
        'support-desc': 'Dedicated support line available around the clock.', 'morocco-title': 'Morocco Ready',
        'morocco-desc': 'Vehicles maintained for all Moroccan terrains and climate.', 'h2-testimonials': 'What Our Clients Say',
        'h4-nav': 'Quick Navigation', 'h4-contact': 'Contact & Booking', 'call-text': '', 'whatsapp-text': 'WhatsApp',
        'address-text': '10 rue ouarzazat hassan rabat', 'copy-right': new Date().getFullYear() + ' BLACK IRIS cars. All rights reserved.',
        'select-location': 'Select a location', 'manual': 'Manual', 'automatic': 'Automatic', 'btn-book-now': 'Book Now',
        'modal-ac-label-short': 'A/C', 'car-seats-label-spaced': ' Seats', 
        'modal-p': 'Choose contact method:', 'btn-whatsapp': 'WhatsApp', 'btn-email': 'Email',
        'car-seats': '5 Seats', 'car-seats-6': '6 Seats',
        'h1-available': 'Available Rental Cars', 'h3-filter': 'Filter Options', 'label-price': 'Price Range (DH/day)',
        'sort-count-text': 'cars available', 'currency': 'Currency', 'eur': 'EUR', 'usd': 'USD',
        'total-text': 'Total', 'for-text': 'for', 'days-text': 'days',
        
        // Sorting
        'sort-recommended': 'Recommended',
        'sort-price-asc': 'Price: Low to High',
        'sort-price-desc': 'Price: High to Low',

        // Sections
        'h2-how-works': 'How It Works', 'p-how-works': 'Rent your car in 3 simple steps.',
        'step-1-title': '1. Choose Your Car', 'step-1-desc': 'Browse our fleet and select the perfect vehicle for your trip.',
        'step-2-title': '2. Send Inquiry', 'step-2-desc': 'Click "Book Now" to send us a request via WhatsApp or email.',
        'step-3-title': '3. We Confirm', 'step-3-desc': 'We confirm availability instantly and arrange the handover.',
        'h2-faq': 'Frequently Asked Questions',
        'faq-q1': 'What documents do I need to rent a car?', 'faq-a1': 'You need a valid driver\'s license (held for at least 2 years), a passport or ID card.',
        'faq-q2': 'Is insurance included in the price?', 'faq-a2': 'Yes, We offer comprehensive coverage (All Risks) options for complete peace of mind.',
        'faq-q3': 'Do you require a security deposit?', 'faq-a3': 'Yes, a security deposit is required. The amount depends on the car category (usually between 5,000 DH and 20,000 DH). It is fully refundable upon safe return of the vehicle.',
        'faq-q4': 'Can you deliver the car to my hotel?', 'faq-a4': 'Absolutely. We offer free delivery to airports and hotels within the city centers of Rabat, Temara and Casablanca.',

        'book-whatsapp-msg-full': (carName, carPrice, city, pickup, dropoff) => `Hello, I am interested in renting the ${carName} (${carPrice}/day).\n\nBooking Details:\n- Location: ${city || 'N/A'}\n- Pickup Date: ${pickup || 'N/A'}\n- Return Date: ${dropoff || 'N/A'}.\n\nPlease confirm availability and help me proceed with the booking.`,
        'book-email-subj-full': (carName, city) => `Car Reservation Inquiry: ${carName} in ${city || 'N/A'}`,
        'book-email-body-full': (carName, carPrice, city, pickup, dropoff) => `Hello,\n\nI am interested in renting the ${carName} (${carPrice}/day).\n\nDetails:\n- Location: ${city || 'N/A'}\n- Pickup Date: ${pickup || 'N/A'}\n- Return Date: ${dropoff || 'N/A'}\n\nPlease confirm availability and provide the next steps for reservation.`,

        'book-whatsapp-msg-concise': (carName, carPrice) => `Hello, I am interested in the ${carName} (${carPrice}/day). Please send me more information about availability and pricing.`,
        'book-email-subj-concise': (carName) => `General Car Inquiry: ${carName}`,
        'book-email-body-concise': (carName, carPrice) => `Hello,\n\nI am interested in the ${carName} (${carPrice}/day) featured on your homepage. Please send me more information about availability and how to book this vehicle.`,
    },
    'fr': {
        'nav-fleet': 'Notre Flotte', 'nav-why': 'Pourquoi Nous Choisir', 'nav-reviews': 'Avis', 'nav-contact': 'Contact', 'nav-faq': 'FAQ',
        'h1-hero': 'Explorez le Maroc. Conduisez la Qualité.', 'p-hero': 'Voitures premium disponibles dans toutes les grandes villes marocaines.',
        'h2-reservation': 'Réservation Rapide', 'label-pickup-city': 'Ville ou Aéroport de Ramassage', 'label-pickup-date': 'Date de Ramassage',
        'label-return-date': 'Date de Retour', 'btn-search': 'Rechercher des Voitures', 'h2-fleet': 'Notre Flotte', 'car-day': '/ jour', 
        'btn-view-all': 'Voir Toutes les Voitures', 
        'h2-promise': 'La Promesse Black Iris', 'pickup-title': 'Ramassage Facile',
        'pickup-desc': 'Service rapide dans tous les principaux aéroports marocains.', 'insured-title': 'Assuré & Prêt',
        'insured-desc': 'Assurance complète incluse pour votre tranquillité d\'esprit.', 'support-title': 'Support Local 24/7',
        'support-desc': 'Ligne d\'assistance dédiée disponible 24 heures sur 24.', 'morocco-title': 'Prêt pour le Maroc',
        'morocco-desc': 'Véhicules entretenus pour tous les terrains et climats marocains.', 'h2-testimonials': 'Ce que disent nos Clients',
        'h4-nav': 'Navigation Rapide', 'h4-contact': 'Contact & Réservation', 'call-text': '', 'whatsapp-text': 'WhatsApp',
        'address-text': '10 rue ouarzazat hassan rabat', 'copy-right': new Date().getFullYear() + ' BLACK IRIS cars. Tous droits réservés.',
        'select-location': 'Sélectionnez un emplacement', 'manual': 'Manuelle', 'automatic': 'Automatique', 'btn-book-now': 'Réserver',
        'modal-ac-label-short': 'Climatisation', 'car-seats-label-spaced': ' Sièges', 
        'modal-p': 'Choisissez la méthode de contact:', 'btn-whatsapp': 'WhatsApp', 'btn-email': 'Email',
        'car-seats': '5 Sièges', 'car-seats-6': '6 Sièges',
        'h1-available': 'Voitures de Location Disponibles', 'h3-filter': 'Options de Filtre', 'label-price': 'Gamme de Prix (DH/jour)',
        'sort-count-text': 'voitures disponibles', 'currency': 'Devise', 'eur': 'EUR', 'usd': 'USD',
        'total-text': 'Total', 'for-text': 'pour', 'days-text': 'jours',

        // Sorting
        'sort-recommended': 'Recommandé',
        'sort-price-asc': 'Prix: Croissant',
        'sort-price-desc': 'Prix: Décroissant',

        // === NEW SECTIONS ===
        'h2-how-works': 'Comment ça marche', 'p-how-works': 'Louez votre voiture en 3 étapes simples.',
        'step-1-title': '1. Choisissez votre voiture', 'step-1-desc': 'Parcourez notre flotte et sélectionnez le véhicule parfait pour votre voyage.',
        'step-2-title': '2. Envoyez une demande', 'step-2-desc': 'Cliquez sur "Réserver" pour nous envoyer une demande via WhatsApp ou email.',
        'step-3-title': '3. Nous confirmons', 'step-3-desc': 'Nous confirmons la disponibilité instantanément et organisons la remise.',
        'h2-faq': 'Questions Fréquentes',
        'faq-q1': 'Quels documents sont nécessaires ?', 'faq-a1': 'Vous avez besoin d\'un permis de conduire valide (depuis au moins 2 ans), d\'un passeport ou d\'une carte d\'identité.',
        'faq-q2': 'L\'assurance est-elle incluse ?', 'faq-a2': 'Oui, nous proposons des options de couverture complète (Tous Risques) pour une tranquillité d\'esprit totale.',
        'faq-q3': 'Exigez-vous une caution ?', 'faq-a3': 'Oui, une caution est requise. Le montant dépend de la catégorie de voiture (généralement entre 5 000 DH et 20 000 DH). Elle est entièrement remboursable au retour sécurisé du véhicule.',
        'faq-q4': 'Pouvez-vous livrer la voiture à mon hôtel ?', 'faq-a4': 'Absolument. Nous offrons la livraison gratuite aux aéroports et aux hôtels dans les centres-villes de Rabat, Témara et Casablanca.',

        'book-whatsapp-msg-full': (carName, carPrice, city, pickup, dropoff) => `Bonjour, je suis intéressé(e) par la location de ${carName} (${carPrice}/jour).\n\nDétails de la réservation:\n- Lieu : ${city || 'N/A'}\n- Date de prise en charge : ${pickup || 'N/A'}\n- Date de retour : ${dropoff || 'N/A'}.\n\nVeuillez confirmer la disponibilité et m'aider à procéder à la réservation.`,
        'book-email-subj-full': (carName, city) => `Demande de réservation pour ${carName} à ${city || 'N/A'}`,
        'book-email-body-full': (carName, carPrice, city, pickup, dropoff) => `Bonjour,\n\nJe suis intéressé(e) par la location de ${carName} (${carPrice}/jour).\n\nDétails:\n- Lieu : ${city || 'N/A'}\n- Date de prise en charge : ${pickup || 'N/A'}\n- Date de retour : ${dropoff || 'N/A'}\n\nVeuillez confirmer la disponibilité et m'indiquer les prochaines étapes pour la réservation.`,
        'book-whatsapp-msg-concise': (carName, carPrice) => `Bonjour, je suis intéressé(e) par la ${carName} (${carPrice}/jour). Veuillez m'envoyer plus d'informations sur la disponibilité et les prix.`,
        'book-email-subj-concise': (carName) => `Demande générale de voiture : ${carName}`,
        'book-email-body-concise': (carName, carPrice) => `Bonjour,\n\nJe suis intéressé(e) par la ${carName} (${carPrice}/jour) présentée sur votre page d'accueil. Veuillez m'envoyer plus d'informations sur la disponibilité et la façon de réserver ce véhicule.`,
    },
    'ar': {
        'nav-fleet': 'أسطولنا', 'nav-why': 'لماذا تختارنا', 'nav-reviews': 'التقييمات', 'nav-contact': 'اتصال', 'nav-faq': 'الأسئلة الشائعة',
        'h1-hero': 'اكتشف المغرب. قد الجودة.', 'p-hero': 'سيارات فاخرة متوفرة في جميع المدن المغربية الكبرى.',
        'h2-reservation': 'حجز سريع', 'label-pickup-city': 'مدينة أو مطار الاستلام', 'label-pickup-date': 'تاريخ الاستلام',
        'label-return-date': 'تاريخ الإرجاع', 'btn-search': 'البحث عن سيارات', 'h2-fleet': 'أسطولنا', 'car-day': '/ يوم', 
        'btn-view-all': 'عرض جميع السيارات', 
        'h2-promise': 'وعد Black Iris', 'pickup-title': 'استلام سهل',
        'pickup-desc': 'خدمة سريعة في جميع المطارات المغربية الرئيسية.', 'insured-title': 'مؤمنة وجاهزة',
        'insured-desc': 'تأمين شامل متضمن لراحة بالك.', 'support-title': 'دعم محلي 24/7',
        'support-desc': 'خط دعم مخصص متاح على مدار الساعة.', 'morocco-title': 'جاهزية للمغرب',
        'morocco-desc': 'مركبات مجهزة لجميع التضاريس والمناخات المغربية.', 'h2-testimonials': 'ماذا يقول عملاؤنا',
        'h4-nav': 'روابط سريعة', 'h4-contact': 'الاتصال والحجز', 'call-text': '', 'whatsapp-text': 'واتساب',
        'address-text': '10 شارع ورزازات حسان الرباط', 'copy-right': new Date().getFullYear() + ' BLACK IRIS cars. جميع الحقوق محفوظة.',
        'select-location': 'اختر موقعًا', 'manual': 'يدوي', 'automatic': 'أوتوماتيكي', 'btn-book-now': 'احجز الآن',
        'modal-ac-label-short': 'مكيف', 'car-seats-label-spaced': ' مقاعد',
        'modal-p': 'اختر طريقة الاتصال:', 'btn-whatsapp': 'واتساب', 'btn-email': 'بريد إلكتروني',
        'car-seats': '5 مقاعد', 'car-seats-6': '6 مقاعد',
        'h1-available': 'سيارات الإيجار المتاحة', 'h3-filter': 'خيارات التصفية', 'label-price': 'نطاق السعر (درهم/يوم)',
        'sort-count-text': 'سيارة متاحة', 'currency': 'العملة', 'eur': 'يورو', 'usd': 'دولار',
        'total-text': 'المجموع', 'for-text': 'لمدة', 'days-text': 'أيام',

        // Sorting
        'sort-recommended': 'الموصى بها',
        'sort-price-asc': 'السعر: من الأقل للأعلى',
        'sort-price-desc': 'السعر: من الأعلى للأقل',

        // === NEW SECTIONS ===
        'h2-how-works': 'كيفية الحجز', 'p-how-works': 'استأجر سيارتك في 3 خطوات بسيطة.',
        'step-1-title': '1. اختر سيارتك', 'step-1-desc': 'تصفح أسطولنا واختر السيارة المثالية لرحلتك.',
        'step-2-title': '2. أرسل طلب', 'step-2-desc': 'انقر على "احجز الآن" لإرسال طلب عبر واتساب أو البريد الإلكتروني.',
        'step-3-title': '3. نحن نؤكد', 'step-3-desc': 'نؤكد التوفر فوراً ونرتب عملية التسليم.',
        'h2-faq': 'الأسئلة الشائعة',
        'faq-q1': 'ما هي الوثائق المطلوبة؟', 'faq-a1': 'تحتاج إلى رخصة قيادة سارية (لمدة عامين على الأقل) وجواز سفر أو بطاقة هوية.',
        'faq-q2': 'هل التأمين مشمول في السعر؟', 'faq-a2': 'نعم، نقدم خيارات تغطية شاملة (جميع المخاطر) لراحة بال تامة.',
        'faq-q3': 'هل تطلبون مبلغ ضمان؟', 'faq-a3': 'نعم، مطلوب مبلغ ضمان. يعتمد المبلغ على فئة السيارة (عادةً ما بين 5000 و 20000 درهم). وهو قابل للاسترداد بالكامل عند إعادة السيارة بأمان.',
        'faq-q4': 'هل يمكنكم توصيل السيارة إلى الفندق؟', 'faq-a4': 'بالتأكيد. نقدم توصيل مجاني للمطارات والفنادق داخل مراكز مدن الرباط وتمارة والدار البيضاء.',

        'book-whatsapp-msg-full': (carName, carPrice, city, pickup, dropoff) => `مرحباً، أنا مهتم باستئجار ${carName} (${carPrice}/يوم).\n\nتفاصيل الحجز:\n- الموقع: ${city || 'N/A'}\n- تاريخ الاستلام: ${pickup || 'N/A'}\n- تاريخ الإرجاع: ${dropoff || 'N/A'}.\n\nالرجاء تأكيد التوفر ومساعدتي في متابعة الحجز.`,
        'book-email-subj-full': (carName, city) => `استفسار حجز سيارة لـ ${carName} في ${city || 'N/A'}`,
        'book-email-body-full': (carName, carPrice, city, pickup, dropoff) => `مرحباً،\n\nأنا مهتم باستئجار ${carName} (${carPrice}/يوم).\n\nالتفاصيل:\n- الموقع: ${city || 'N/A'}\n- تاريخ الاستلام: ${pickup || 'N/A'}\n- تاريخ الإرجاع: ${dropoff || 'N/A'}\n\nالرجاء تأكيد التوفر وتزويدي بالخطوات التالية للحجز.`,
        'book-whatsapp-msg-concise': (carName, carPrice) => `مرحباً، أنا مهتم بـ ${carName} (${carPrice}/يوم). الرجاء إرسال المزيد من المعلومات حول التوفر والتسعير.`,
        'book-email-subj-concise': (carName) => `استفسار عام عن سيارة: ${carName}`,
        'book-email-body-concise': (carName, carPrice) => `مرحباً،\n\nأنا مهتم بـ ${carName} (${carPrice}/يوم) المعروضة على الصفحة الرئيسية. الرجاء إرسال المزيد من المعلومات حول التوفر وكيفية حجز هذه المركبة.`,
    }
};


Object.assign(translations.en, {
  "daily-rate": "Daily Rate",
  "loading-cars": "Loading cars...",
  "searching": "Searching...",
  "show-more": "Show More",
  "filter-gear": "Transmission",
  "filter-type": "Vehicle Type",
  "filter-fuel": "Fuel Type",
  "filter-apply": "Apply Filters",
  "filter-empty": "No cars match filters.",
  "fleet-error": "Error loading cars. Check internet connection.",
  "footer-description": "Your reliable partner for car rentals across Morocco.",
  "title-home": "BLACK IRIS cars - Car Rental in Morocco",
  "title-cars": "Available Cars | Black Iris Cars",
  "review-1": "\"Rented from Casablanca airport. The process was smooth, and the car performed flawlessly. Excellent service!\"",
  "review-2": "\"Friendly staff in Meknes, and the price was transparent—no hidden costs. Highly recommend.\"",
  "review-3": "\"Needed a last-minute SUV in Tangier. The booking was confirmed instantly. The vehicle was clean and modern.\"",
  "vehicle-sedan": "Sedan",
  "vehicle-hatchback": "Hatchback",
  "vehicle-coupe": "Coupe",
  "vehicle-suv": "SUV",
  "vehicle-crossover": "Crossover",
  "vehicle-suv-filter": "SUV / Crossover",
  "vehicle-luxury-suv": "Luxury SUV",
  "vehicle-luxury": "Luxury",
  "vehicle-sports": "Sports",
  "vehicle-convertible": "Convertible",
  "vehicle-van": "Van",
  "vehicle-truck": "Truck",
  "vehicle-car": "Car",
  "vehicle-diesel": "Diesel",
  "vehicle-essence": "Essence",
  "vehicle-electric": "Electric",
  "vehicle-hybrid": "Hybrid"
});
Object.assign(translations.fr, {
  "daily-rate": "Tarif journalier",
  "loading-cars": "Chargement des véhicules…",
  "searching": "Recherche en cours…",
  "show-more": "Voir plus",
  "filter-gear": "Boîte de vitesses",
  "filter-type": "Type de véhicule",
  "filter-fuel": "Carburant",
  "filter-apply": "Appliquer les filtres",
  "filter-empty": "Aucun véhicule ne correspond à ces filtres.",
  "fleet-error": "Impossible de charger les véhicules. Vérifiez votre connexion Internet.",
  "footer-description": "Votre partenaire de confiance pour louer une voiture partout au Maroc.",
  "title-home": "BLACK IRIS cars - Location de voitures au Maroc",
  "title-cars": "Voitures disponibles | Black Iris Cars",
  "review-1": "« J’ai loué une voiture à l’aéroport de Casablanca. Tout s’est bien passé et la voiture a fonctionné à merveille. Excellent service ! »",
  "review-2": "« Personnel accueillant à Meknès et prix transparent, sans frais cachés. Je recommande vivement. »",
  "review-3": "« Il me fallait un SUV à la dernière minute à Tanger. Ma réservation a été confirmée immédiatement. Le véhicule était propre et moderne. »",
  "vehicle-sedan": "Berline",
  "vehicle-hatchback": "Citadine à hayon",
  "vehicle-coupe": "Coupé",
  "vehicle-suv": "SUV",
  "vehicle-crossover": "Crossover",
  "vehicle-suv-filter": "SUV / Crossover",
  "vehicle-luxury-suv": "SUV de luxe",
  "vehicle-luxury": "Luxe",
  "vehicle-sports": "Sport",
  "vehicle-convertible": "Cabriolet",
  "vehicle-van": "Monospace",
  "vehicle-truck": "Camion",
  "vehicle-car": "Voiture",
  "vehicle-diesel": "Diesel",
  "vehicle-essence": "Essence",
  "vehicle-electric": "Électrique",
  "vehicle-hybrid": "Hybride"
});
Object.assign(translations.ar, {
  "daily-rate": "السعر اليومي",
  "loading-cars": "جارٍ تحميل السيارات…",
  "searching": "جارٍ البحث…",
  "show-more": "عرض المزيد",
  "filter-gear": "ناقل الحركة",
  "filter-type": "نوع السيارة",
  "filter-fuel": "نوع الوقود",
  "filter-apply": "تطبيق الفلاتر",
  "filter-empty": "لا توجد سيارات تطابق هذه الفلاتر.",
  "fleet-error": "تعذر تحميل السيارات. تحقق من اتصالك بالإنترنت.",
  "footer-description": "شريكك الموثوق لكراء السيارات في جميع أنحاء المغرب.",
  "title-home": "BLACK IRIS cars - كراء السيارات في المغرب",
  "title-cars": "السيارات المتاحة | Black Iris Cars",
  "review-1": "«استأجرت سيارة من مطار الدار البيضاء. كانت الإجراءات سهلة والسيارة ممتازة. خدمة رائعة!»",
  "review-2": "«فريق ودود في مكناس وسعر واضح بلا رسوم خفية. أنصح بهم بشدة.»",
  "review-3": "«احتجت إلى سيارة رياضية متعددة الاستخدامات في آخر لحظة بطنجة. تأكد الحجز فورًا وكانت السيارة نظيفة وحديثة.»",
  "vehicle-sedan": "سيدان",
  "vehicle-hatchback": "هاتشباك",
  "vehicle-coupe": "كوبيه",
  "vehicle-suv": "سيارة رياضية متعددة الاستخدامات",
  "vehicle-crossover": "كروس أوفر",
  "vehicle-suv-filter": "سيارات SUV وكروس أوفر",
  "vehicle-luxury-suv": "سيارة SUV فاخرة",
  "vehicle-luxury": "فاخرة",
  "vehicle-sports": "رياضية",
  "vehicle-convertible": "مكشوفة",
  "vehicle-van": "سيارة عائلية",
  "vehicle-truck": "شاحنة",
  "vehicle-car": "سيارة",
  "vehicle-diesel": "ديزل",
  "vehicle-essence": "بنزين",
  "vehicle-electric": "كهربائية",
  "vehicle-hybrid": "هجينة"
});

function rentalDuration(days,lang) {
    if (lang === 'ar') {
        if (days === 1) return 'يوم واحد';
        if (days === 2) return 'يومين';
        return days + (days % 100 >= 3 && days % 100 <= 10 ? ' أيام' : ' يومًا');
    }
    const unit = days === 1 ? (lang === 'fr' ? 'jour' : 'day') : translations[lang]['days-text'];
    return days + ' ' + unit;
}

function vehicleLabel(value,lang) {
    const key = 'vehicle-' + value.trim().toLowerCase().replace(/[ _]+/g, '-');
    return translations[lang][key] || value;
}

// Use the option value for storage. Also recognize previously saved English labels.
const pickupLabels = {
    "Black Iris Cars AGENCE (Rabat)": {"en": "Black Iris Cars AGENCE (Rabat)", "fr": "Agence Black Iris Cars (Rabat)", "ar": "وكالة بلاك إيريس كارز (الرباط)"},
    "Casablanca Airport": {"en": "Casablanca Mohammed V Airport (CMN)", "fr": "Aéroport Mohammed V de Casablanca (CMN)", "ar": "مطار محمد الخامس بالدار البيضاء (CMN)"},
    "Marrakech Airport": {"en": "Marrakech Menara Airport (RAK)", "fr": "Aéroport Marrakech-Ménara (RAK)", "ar": "مطار مراكش المنارة (RAK)"},
    "Rabat Airport": {"en": "Rabat–Salé Airport (RBA)", "fr": "Aéroport Rabat-Salé (RBA)", "ar": "مطار الرباط سلا (RBA)"},
    "Tangier Airport": {"en": "Tangier Ibn Battouta Airport (TNG)", "fr": "Aéroport Tanger-Ibn Battouta (TNG)", "ar": "مطار طنجة ابن بطوطة (TNG)"},
    "Fes Airport": {"en": "Fes Saïss Airport (FEZ)", "fr": "Aéroport Fès-Saïss (FEZ)", "ar": "مطار فاس سايس (FEZ)"},
    "Casablanca": {"en": "Casablanca", "fr": "Casablanca", "ar": "الدار البيضاء"},
    "Marrakech": {"en": "Marrakech", "fr": "Marrakech", "ar": "مراكش"},
    "Rabat": {"en": "Rabat", "fr": "Rabat", "ar": "الرباط"},
    "Tangier": {"en": "Tangier", "fr": "Tanger", "ar": "طنجة"},
    "Fes": {"en": "Fes", "fr": "Fès", "ar": "فاس"},
    "Meknes": {"en": "Meknes", "fr": "Meknès", "ar": "مكناس"},
    "Sale": {"en": "Sale", "fr": "Salé", "ar": "سلا"},
    "Temara": {"en": "Temara", "fr": "Témara", "ar": "تمارة"},
};
for (const [value, labels] of Object.entries(pickupLabels)) {
    for (const lang of Object.keys(labels)) translations[lang]['pickup-' + value] = labels[lang];
}

function pickupLabel(value, lang) {
    if (value === 'Black Iris Cars AGENCE (Temara)') value = 'Black Iris Cars AGENCE (Rabat)';
    const labels = Object.values(pickupLabels).find(item => item.en === value);
    return translations[lang]['pickup-' + value] || labels?.[lang] || value;
}

// Shared by the homepage and fleet results.
function publicPrice(basePrice, currency, rates) {
    if (currency === 'EUR') return { price: (basePrice * rates.EUR).toFixed(0), symbol: '€' };
    if (currency === 'USD') return { price: (basePrice * rates.USD).toFixed(0), symbol: '$' };
    return { price: basePrice, symbol: '' };
}

function publicFuel(fuel) {
    return fuel === 'Petrol' ? 'Essence' : fuel;
}

function updateAllSelectors(selector, value) {
    document.querySelectorAll(selector).forEach(sel => sel.value = value);
}

async function refreshRates(rates) {
    try {
        const response = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/mad.json', {
            signal: AbortSignal.timeout(5000)
        });
        if (!response.ok) return false;
        const { mad } = await response.json();
        if (![mad.eur, mad.usd].every(rate => Number.isFinite(rate) && rate > 0)) return false;
        rates.EUR = mad.eur;
        rates.USD = mad.usd;
        return true;
    } catch {
        return false;
    }
}

function showCarDetails(currentLang, [carName, carPriceWithSymbol, carImg, carTrans, carSeats, carFuel, carDesc], rentalLocation="", rentalPickupDate="", rentalReturnDate="") {
    const dict = translations[currentLang];
    document.getElementById('modal-car-name').textContent = carName;
    document.getElementById('modal-car-image').src = carImg;
    document.getElementById('modal-transmission').textContent = carTrans;
    document.getElementById('modal-seats-value').textContent = carSeats;
    document.getElementById('modal-fuel').textContent = carFuel;
    document.getElementById('modal-car-desc').textContent = carDesc;
    document.getElementById('modal-car-price').textContent = carPriceWithSymbol;

    const city = pickupLabel(rentalLocation, currentLang);
    const mode = rentalPickupDate ? 'full' : 'concise';
    const args = [carName, carPriceWithSymbol, city, rentalPickupDate, rentalReturnDate];
    const whatsappMessage = dict['book-whatsapp-msg-' + mode](...args);
    const subject = dict['book-email-subj-' + mode](carName, city);
    const body = dict['book-email-body-' + mode](...args);
    document.getElementById('email-link').href =
        `mailto:blackiriscars@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    document.getElementById('whatsapp-link').href = `https://wa.me/212602020402?text=${encodeURIComponent(whatsappMessage)}`;
    document.getElementById('contact-options').classList.add('hidden');
    document.getElementById('modal-book-button').classList.remove('hidden');

    document.getElementById('modal-book-button').onclick = () => {
        document.getElementById('contact-options').classList.remove('hidden');
        document.getElementById('modal-book-button').classList.add('hidden');
    };

    const modal = document.getElementById('car-detail-modal');
    modal.classList.remove('hidden');
    setTimeout(() => { document.getElementById('modal-detail-content').classList.remove('scale-95', 'opacity-0'); }, 10);
    document.body.classList.add('overflow-hidden');
}


// Public pages never query Firebase. Prefer a live listing and retain the
// most recent successful public response in this browser for short outages.
async function publicCars(limit) {
    const url = 'https://iris-fleet.blackiris-gps.workers.dev/cars';
    const key = 'iris-public-cars-v1';
    const valid = cars => Array.isArray(cars) && cars.every(car =>
        car?.id && car.data && Object.hasOwn(car.data, 'sortOrder'));
    const result = cars => cars.slice(0, limit).map(({id, data}) => ({id, data: () => data}));
    for (let attempt = 0; attempt < 2; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
            const response = await fetch(url, {cache:'no-store', signal:controller.signal});
            if (!response.ok) throw Error('Fleet unavailable');
            const cars = await response.json();
            if (!valid(cars)) throw Error('Incomplete fleet');
            try { localStorage.setItem(key, JSON.stringify({time: Date.now(), cars})); } catch {}
            return result(cars);
        } catch {
            // Retry once, even if private browsing disabled local storage.
        } finally {
            clearTimeout(timer);
        }
    }
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved && Date.now() - saved.time < 3600000 && valid(saved.cars)) return result(saved.cars);
    } catch {}
    throw Error('Fleet unavailable');
}
