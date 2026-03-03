/**
 * Lens Price Seed Data
 * Extracted from the client's price sheets.
 * This file is used ONLY FOR INITIAL SEEDING of Firestore.
 * After seeding, all data is managed via the Lens Management page.
 */

const lensCategories = [
    // ─────────────────────────────────────────────────────
    // Category 1: عادي (Standard) — Low Power
    // ─────────────────────────────────────────────────────
    {
        name: 'Standard',
        nameAr: 'عادي',
        sphMin: 0,
        sphMax: -3.75,
        sortOrder: 1,
        coatings: [
            {
                id: 'white',
                name: 'بلاستيك ابيض',
                origins: [
                    { name: 'صيني', priceMin: 150, priceMax: 190 },
                    { name: 'ياباني', priceMin: 350, priceMax: 350 },
                    { name: 'كوري', priceMin: 390, priceMax: 390 },
                    { name: 'إيطالي', priceMin: 950, priceMax: 950 },
                    { name: 'ألماني', priceMin: 650, priceMax: 650 },
                    { name: 'فرنساوي', priceMin: 950, priceMax: 950 },
                ]
            },
            {
                id: 'ar',
                name: 'بلاستيك AR',
                origins: [
                    { name: 'صيني', priceMin: 250, priceMax: 490 },
                    { name: 'ياباني', priceMin: 650, priceMax: 950 },
                    { name: 'كوري', priceMin: 750, priceMax: 1100 },
                    { name: 'إيطالي', priceMin: 1250, priceMax: 1250 },
                    { name: 'ألماني', priceMin: 1250, priceMax: 1500 },
                    { name: 'فرنساوي', priceMin: 1350, priceMax: 1650 },
                ]
            },
            {
                id: 'bluecut',
                name: 'بلاستيك بلو كات',
                origins: [
                    { name: 'صيني', priceMin: 450, priceMax: 650 },
                    { name: 'ياباني', priceMin: 850, priceMax: 1500 },
                    { name: 'كوري', priceMin: 850, priceMax: 1600 },
                    { name: 'إيطالي', priceMin: 1850, priceMax: 2100 },
                    { name: 'ألماني', priceMin: 1250, priceMax: 3500 },
                    { name: 'فرنساوي', priceMin: 1400, priceMax: 1950 },
                ]
            }
        ]
    },

    // ─────────────────────────────────────────────────────
    // Category 2: ضد الكسر (Anti-Break) — Budget
    // ─────────────────────────────────────────────────────
    {
        name: 'Anti-Break',
        nameAr: 'ضد الكسر',
        sphMin: 0,
        sphMax: -3.75,
        sortOrder: 2,
        coatings: [
            {
                id: 'ar',
                name: 'بلاستيك AR',
                origins: [
                    { name: 'صيني', priceMin: 850, priceMax: 950 },
                    { name: 'ياباني', priceMin: 1250, priceMax: 1250 },
                    { name: 'كوري', priceMin: 1350, priceMax: 1350 },
                    { name: 'إيطالي', priceMin: 1500, priceMax: 1500 },
                    { name: 'ألماني', priceMin: 1700, priceMax: 1700 },
                    { name: 'فرنساوي', priceMin: 2250, priceMax: 2250 },
                ]
            },
            {
                id: 'ar_bluecut',
                name: 'بلاستيك AR بلو كات',
                origins: [
                    { name: 'صيني', priceMin: 1250, priceMax: 1400 },
                    { name: 'ياباني', priceMin: 1550, priceMax: 1550 },
                    { name: 'كوري', priceMin: 1850, priceMax: 1850 },
                    { name: 'إيطالي', priceMin: 1650, priceMax: 1650 },
                    { name: 'ألماني', priceMin: 1900, priceMax: 1900 },
                    { name: 'فرنساوي', priceMin: 2500, priceMax: 2500 },
                ]
            },
            {
                id: 'photo_bluecut',
                name: 'بلاستيك بلو كات ضد الكسر فوتو',
                origins: [
                    { name: 'صيني', priceMin: 1800, priceMax: 1950 },
                    { name: 'ياباني', priceMin: 1850, priceMax: 1850 },
                    { name: 'كوري', priceMin: 2250, priceMax: 2250 },
                    { name: 'إيطالي', priceMin: 2400, priceMax: 2400 },
                    { name: 'ألماني', priceMin: 3900, priceMax: 3900 },
                    { name: 'فرنساوي', priceMin: 3900, priceMax: 3900 },
                ]
            }
        ]
    },

    // ─────────────────────────────────────────────────────
    // Category 3: فوتو (Photo/Transition)
    // ─────────────────────────────────────────────────────
    {
        name: 'Photo/Transition',
        nameAr: 'فوتو',
        sphMin: 0,
        sphMax: -3.75,
        sortOrder: 3,
        coatings: [
            {
                id: 'photo_grey',
                name: 'فوتو جراى',
                origins: [
                    { name: 'صيني', priceMin: 650, priceMax: 950 },
                    { name: 'ياباني', priceMin: 1250, priceMax: 1250 },
                    { name: 'كوري', priceMin: 1350, priceMax: 1350 },
                    { name: 'إيطالي', priceMin: 1550, priceMax: 1550 },
                    { name: 'ألماني', priceMin: 1800, priceMax: 2500 },
                    { name: 'فرنساوي', priceMin: 1850, priceMax: 2900 },
                ]
            },
            {
                id: 'photo_brown',
                name: 'فوتو براون',
                origins: [
                    { name: 'صيني', priceMin: 650, priceMax: 950 },
                    { name: 'ياباني', priceMin: 1250, priceMax: 1250 },
                    { name: 'كوري', priceMin: 1350, priceMax: 1350 },
                    { name: 'إيطالي', priceMin: 1550, priceMax: 1550 },
                    { name: 'ألماني', priceMin: 1800, priceMax: 2500 },
                    { name: 'فرنساوي', priceMin: 1850, priceMax: 2900 },
                ]
            },
            {
                id: 'bluecut_brown_grey',
                name: 'بلاستيك بلو كات (براون/جراى)',
                origins: [
                    { name: 'صيني', priceMin: 1250, priceMax: 1500 },
                    { name: 'ياباني', priceMin: 1700, priceMax: 1950 },
                    { name: 'كوري', priceMin: 1850, priceMax: 2250 },
                    { name: 'إيطالي', priceMin: 2350, priceMax: 2350 },
                    { name: 'ألماني', priceMin: 2500, priceMax: 2950 },
                    { name: 'فرنساوي', priceMin: 3900, priceMax: 4500 },
                ]
            },
            {
                id: 'glass',
                name: 'زجاج',
                origins: [
                    { name: 'صيني', priceMin: 650, priceMax: 850 },
                    { name: 'فرنساوي', priceMin: 1150, priceMax: 1250 },
                ]
            }
        ]
    },

    // ─────────────────────────────────────────────────────
    // Category 4: Compressed 1.6 — SPH (-4.0 to -5.5)
    // ─────────────────────────────────────────────────────
    {
        name: 'Compressed 1.6',
        nameAr: 'مضغوطة 1.6',
        sphMin: -4.0,
        sphMax: -5.5,
        sortOrder: 4,
        coatings: [
            {
                id: 'ar_16',
                name: 'AR 1.6 بلاستيك',
                origins: [
                    { name: 'صيني', priceMin: 750, priceMax: 950 },
                    { name: 'ياباني بلاتينيوم', priceMin: 1250, priceMax: 1450 },
                    { name: 'كوري', priceMin: 1600, priceMax: 1800 },
                    { name: 'إيطالي', priceMin: 1950, priceMax: 2100 },
                    { name: 'ألماني', priceMin: 2250, priceMax: 2350 },
                    { name: 'سيجما', priceMin: 1300, priceMax: 1500 },
                    { name: 'ديفل إيطالي', priceMin: 2850, priceMax: 3000 },
                    { name: 'ستار فيجن', priceMin: 3500, priceMax: 3650 },
                    { name: 'كوداك', priceMin: 4290, priceMax: 4350 },
                    { name: 'سايكو', priceMin: 4350, priceMax: 4500 },
                    { name: 'هويا', priceMin: 4500, priceMax: 4650 },
                    { name: 'بيكسيل', priceMin: 5000, priceMax: 5550 },
                    { name: 'زايس', priceMin: 6000, priceMax: 6500 },
                ]
            },
            {
                id: 'ar_bluecut_16',
                name: 'بلاستيك AR بلو كات 1.6',
                origins: [
                    { name: 'صيني', priceMin: 950, priceMax: 1150 },
                    { name: 'ياباني بلاتينيوم', priceMin: 1500, priceMax: 1600 },
                    { name: 'كوري', priceMin: 1850, priceMax: 1950 },
                    { name: 'إيطالي', priceMin: 2250, priceMax: 2400 },
                    { name: 'ألماني', priceMin: 2500, priceMax: 2650 },
                    { name: 'سيجما', priceMin: 1650, priceMax: 1750 },
                    { name: 'ديفل إيطالي', priceMin: 3500, priceMax: 3800 },
                    { name: 'ستار فيجن', priceMin: 4000, priceMax: 4250 },
                    { name: 'كوداك', priceMin: 4500, priceMax: 4700 },
                    { name: 'سايكو', priceMin: 4850, priceMax: 5000 },
                    { name: 'هويا', priceMin: 5250, priceMax: 5400 },
                    { name: 'بيكسيل', priceMin: 5600, priceMax: 5750 },
                    { name: 'زايس', priceMin: 6700, priceMax: 7000 },
                ]
            },
            {
                id: 'photo_bluecut_16',
                name: 'بلاستيك بلو كات فوتو 1.6',
                origins: [
                    { name: 'صيني', priceMin: 1650, priceMax: 1800 },
                    { name: 'ياباني بلاتينيوم', priceMin: 2500, priceMax: 2650 },
                    { name: 'كوري', priceMin: 3250, priceMax: 3500 },
                    { name: 'إيطالي', priceMin: 4000, priceMax: 4500 },
                    { name: 'ألماني', priceMin: 5000, priceMax: 5500 },
                    { name: 'سيجما', priceMin: 2850, priceMax: 3100 },
                    { name: 'ديفل إيطالي', priceMin: 6000, priceMax: 6500 },
                    { name: 'ستار فيجن', priceMin: 6850, priceMax: 7000 },
                    { name: 'كوداك', priceMin: 7250, priceMax: 7500 },
                    { name: 'سايكو', priceMin: 7850, priceMax: 8000 },
                    { name: 'هويا', priceMin: 8250, priceMax: 8500 },
                    { name: 'بيكسيل', priceMin: 8900, priceMax: 9000 },
                    { name: 'زايس', priceMin: 9500, priceMax: 10000 },
                ]
            }
        ]
    },

    // ─────────────────────────────────────────────────────
    // Category 5: Compressed 1.67 — SPH (-6.0 to -12.0)
    // ─────────────────────────────────────────────────────
    {
        name: 'Compressed 1.67',
        nameAr: 'مضغوطة 1.67',
        sphMin: -6.0,
        sphMax: -12.0,
        sortOrder: 5,
        coatings: [
            {
                id: 'ar_167',
                name: 'AR 1.67 بلاستيك',
                origins: [
                    { name: 'صيني', priceMin: 1600, priceMax: 1800 },
                    { name: 'ياباني بلاتينيوم', priceMin: 2500, priceMax: 2650 },
                    { name: 'كوري', priceMin: 3250, priceMax: 3500 },
                    { name: 'إيطالي', priceMin: 4000, priceMax: 4250 },
                    { name: 'ألماني', priceMin: 4800, priceMax: 5000 },
                    { name: 'سيجما', priceMin: 2850, priceMax: 3100 },
                    { name: 'ديفل إيطالي', priceMin: 5500, priceMax: 5800 },
                    { name: 'ستار فيجن', priceMin: 6000, priceMax: 6250 },
                    { name: 'كوداك', priceMin: 6500, priceMax: 6750 },
                    { name: 'سايكو', priceMin: 7250, priceMax: 7500 },
                    { name: 'هويا', priceMin: 8000, priceMax: 8250 },
                    { name: 'بيكسيل', priceMin: 8500, priceMax: 8700 },
                    { name: 'زايس', priceMin: 9500, priceMax: 9850 },
                ]
            },
            {
                id: 'ar_bluecut_167',
                name: 'بلاستيك AR بلو كات 1.67',
                origins: [
                    { name: 'صيني', priceMin: 1950, priceMax: 2100 },
                    { name: 'ياباني بلاتينيوم', priceMin: 2850, priceMax: 3100 },
                    { name: 'كوري', priceMin: 3850, priceMax: 4000 },
                    { name: 'إيطالي', priceMin: 4500, priceMax: 4850 },
                    { name: 'ألماني', priceMin: 5100, priceMax: 5250 },
                    { name: 'سيجما', priceMin: 3500, priceMax: 3650 },
                    { name: 'ديفل إيطالي', priceMin: 5850, priceMax: 6100 },
                    { name: 'ستار فيجن', priceMin: 6400, priceMax: 6600 },
                    { name: 'كوداك', priceMin: 6800, priceMax: 7000 },
                    { name: 'سايكو', priceMin: 7800, priceMax: 8100 },
                    { name: 'هويا', priceMin: 8400, priceMax: 8650 },
                    { name: 'بيكسيل', priceMin: 9100, priceMax: 9250 },
                    { name: 'زايس', priceMin: 10000, priceMax: 10250 },
                ]
            },
            {
                id: 'photo_bluecut_167',
                name: 'بلاستيك بلو كات فوتو 1.67',
                origins: [
                    { name: 'صيني', priceMin: 2850, priceMax: 3100 },
                    { name: 'ياباني بلاتينيوم', priceMin: 3500, priceMax: 3650 },
                    { name: 'كوري', priceMin: 4500, priceMax: 4800 },
                    { name: 'إيطالي', priceMin: 5500, priceMax: 5650 },
                    { name: 'ألماني', priceMin: 5650, priceMax: 5800 },
                    { name: 'سيجما', priceMin: 4000, priceMax: 4250 },
                    { name: 'ديفل إيطالي', priceMin: 6800, priceMax: 7000 },
                    { name: 'ستار فيجن', priceMin: 7000, priceMax: 7250 },
                    { name: 'كوداك', priceMin: 7400, priceMax: 7600 },
                    { name: 'سايكو', priceMin: 8350, priceMax: 8500 },
                    { name: 'هويا', priceMin: 8900, priceMax: 9150 },
                    { name: 'بيكسيل', priceMin: 9500, priceMax: 9650 },
                    { name: 'زايس', priceMin: 10500, priceMax: 10700 },
                ]
            }
        ]
    }
];

export default lensCategories;
