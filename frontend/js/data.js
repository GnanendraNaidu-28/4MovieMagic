/**
 * MOVIE MAGIC - Verified December 2026 Movie Catalog & Protected Store
 * ---------------------------------------------------------------------------
 * IMPORTANT:
 * - Primary storage key: `movieMagic_movies_v1`
 * - Pre-migration backup key: `movieMagic_movies_backup_v1`
 * - Non-destructive migration preserves ALL existing user-added / recovered
 *   records in localStorage, never overwrites existing IDs, and prevents
 *   duplicate entries or empty-array wipes.
 */

window.MOVIE_MAGIC_CONFIG = {
  dataSource: 'LOCAL_STORAGE_WITH_VERIFIED_CATALOG',
  storageKey: 'movieMagic_movies_v1',
  backupStorageKey: 'movieMagic_movies_backup_v1',
  catalogVersionKey: 'movieMagic_catalog_version',
  catalogVersion: '2026-12-v1',
  phase: '6-catalog-2026-12',
  supportedCities: ['Hyderabad', 'Bengaluru', 'Mumbai', 'Delhi NCR', 'Chennai']
};

window.MOVIE_MAGIC_DEMO_MOVIES = [
  {
    id: 'mov-101',
    title: 'Ramayana: Part One',
    genres: ['Action', 'Adventure', 'Drama'],
    language: 'Hindi',
    duration: '3h 15m',
    releaseDate: '2026-11-05',
    rating: 'Not Rated',
    format: 'IMAX 2D',
    director: 'Nitesh Tiwari',
    poster: 'https://upload.wikimedia.org/wikipedia/en/4/48/Ramayana_Part_1_%28poster%29.jpg',
    fallbackPoster: 'images/posters/crown-of-ash.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Ramayana+Part+One+2026+Official+Trailer',
    cast: ['Ranbir Kapoor', 'Yash', 'Sai Pallavi', 'Sunny Deol', 'Ravi Dubey'],
    description:
      'Based on Valmiki’s Hindu epic, Part One chronicles the life of Prince Rama from his youth in Ayodhya up to the beginning of his 14-year exile.',
    status: 'now_showing',
    isFeatured: true,
    isPopular: true,
    isRecentlyReleased: true,
    popularityRank: 1,
    bookingTrend: 'Pan-India Blockbuster'
  },
  {
    id: 'mov-102',
    title: 'Eetha',
    genres: ['Drama', 'Musical'],
    language: 'Hindi',
    duration: '2h 52m',
    releaseDate: '2026-12-04',
    rating: 'Not Rated',
    format: '2D',
    director: 'Laxman Utekar',
    poster: 'https://upload.wikimedia.org/wikipedia/en/3/31/Eetha_poster.jpg',
    fallbackPoster: 'images/posters/velvet-monsoon.svg',
    trailerUrl: 'https://www.youtube.com/@MaddockFilms',
    cast: ['Shraddha Kapoor', 'Randeep Hooda', 'Mohammed Zeeshan Ayyub', 'Nana Patekar'],
    description:
      'A biographical musical drama inspired by the life and artistic legacy of legendary Lavani and Tamasha performer Vithabai Narayangaonkar.',
    status: 'now_showing',
    isFeatured: true,
    isPopular: true,
    isRecentlyReleased: true,
    popularityRank: 2,
    bookingTrend: '₹120Cr+ Box Office'
  },
  {
    id: 'mov-103',
    title: 'Maatrubhumi: May War Rest in Peace',
    genres: ['Action', 'Drama'],
    language: 'Hindi',
    duration: '2h 34m',
    releaseDate: '2026-12-04',
    rating: 'Not Rated',
    format: '2D / Dolby',
    director: 'Apoorva Lakhia',
    poster: 'https://upload.wikimedia.org/wikipedia/en/f/f0/Maatrubhumi_film_poster.jpg',
    fallbackPoster: 'images/posters/crimson-horizon.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Maatrubhumi+May+War+Rest+in+Peace+2026+Official+Trailer',
    cast: ['Salman Khan', 'Chitrangada Singh', 'Zeyn Shaw', 'Ankur Bhatia'],
    description:
      'A Hindi war drama inspired by real-life border standoffs, starring Salman Khan as an Indian Army commander confronting conflict and sacrifice.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'Now Running'
  },
  {
    id: 'mov-104',
    title: 'Yeh Prem Mol Liya',
    genres: ['Romance', 'Drama'],
    language: 'Hindi',
    duration: '2h 53m',
    releaseDate: '2026-11-27',
    rating: 'Not Rated',
    format: '2D',
    director: 'Sooraj Barjatya',
    poster: 'https://upload.wikimedia.org/wikipedia/en/c/cf/Yeh_Prem_Mol_Liya_film_poster.jpg',
    fallbackPoster: 'images/posters/velvet-monsoon.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Yeh+Prem+Mol+Liya+2026+Official+Trailer',
    cast: ['Ayushmann Khurrana', 'Sharvari', 'Anupam Kher', 'Supriya Pathak'],
    description:
      'A Rajshri Productions romantic family drama directed by Sooraj Barjatya celebrating love, values, and family bonds.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'Family Favorite'
  },
  {
    id: 'mov-105',
    title: 'Gunmaaster G9',
    genres: ['Action', 'Thriller'],
    language: 'Hindi',
    duration: '2h 23m',
    releaseDate: '2026-11-27',
    rating: 'Not Rated',
    format: '2D',
    director: 'Aditya Datt',
    poster: 'https://upload.wikimedia.org/wikipedia/en/f/f4/Gunmaaster_G9_film_poster.jpg',
    fallbackPoster: 'images/posters/midnight-metro-09.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Gunmaaster+G9+2026+Official+Trailer',
    cast: ['Emraan Hashmi', 'Genelia Deshmukh', 'Aparshakti Khurana'],
    description:
      'A stylized romantic action-thriller starring Emraan Hashmi in the titular role with music by Himesh Reshammiya.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'Now Running'
  },
  {
    id: 'mov-106',
    title: 'Vrushakarma',
    genres: ['Action', 'Mystery', 'Thriller'],
    language: 'Telugu',
    duration: '2h 50m',
    releaseDate: '2026-12-04',
    rating: 'Not Rated',
    format: 'Dolby Atmos',
    director: 'Karthik Varma Dandu',
    poster: 'https://upload.wikimedia.org/wikipedia/en/e/ef/Vrushakarma_%28film%29_poster.jpg',
    fallbackPoster: 'images/posters/deccan-protocol.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Vrushakarma+Naga+Chaitanya+Official+Trailer',
    cast: ['Naga Chaitanya', 'Meenakshi Chaudhary', 'Jayaram', 'Sparsh Shrivastava'],
    description:
      'Written by Sukumar, this supernatural mystery thriller follows a treasure hunter confronting an ancient yet newly emerged threat.',
    status: 'now_showing',
    isFeatured: true,
    isPopular: true,
    isRecentlyReleased: true,
    popularityRank: 3,
    bookingTrend: 'Fast Filling'
  },
  {
    id: 'mov-107',
    title: 'Bhogi',
    genres: ['Action', 'Drama'],
    language: 'Telugu',
    duration: '2h 34m',
    releaseDate: '2026-11-27',
    rating: 'Not Rated',
    format: '2D',
    director: 'Sampath Nandi',
    poster: 'https://upload.wikimedia.org/wikipedia/en/2/2d/Bhogi_%28film%29_poster.jpg',
    fallbackPoster: 'images/posters/crown-of-ash.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Bhogi+Sharwanand+2026+Official+Trailer',
    cast: ['Sharwanand', 'Anupama Parameswaran', 'Dimple Hayathi', 'Sharath Lohithaswa'],
    description:
      'Set in the 1960s along the Telangana-Maharashtra border, a furnace worker revolts against a ruthless landlord after mysterious disappearances strike his village.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'Now Running'
  },
  {
    id: 'mov-108',
    title: 'ENE Repeat',
    genres: ['Comedy', 'Drama'],
    language: 'Telugu',
    duration: '2h 43m',
    releaseDate: '2026-11-19',
    rating: 'Not Rated',
    format: '2D',
    director: 'Tharun Bhascker',
    poster: 'https://upload.wikimedia.org/wikipedia/en/9/95/Ene_repeat_poster.png',
    fallbackPoster: 'images/posters/laughing-room-7.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=ENE+Repeat+Tharun+Bhascker+Trailer',
    cast: ['Vishwak Sen', 'Abhinav Gomatam', 'Srinath Maganti', 'Venkatesh Kakumanu'],
    description:
      'Seven years after their Goa escapade, four disorganized friends reunite for another chaotic filmmaking adventure in Thailand.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: true,
    isRecentlyReleased: true,
    popularityRank: 6,
    bookingTrend: 'Youth Favorite'
  },
  {
    id: 'mov-109',
    title: 'Alias Rukmini',
    genres: ['Romance', 'Comedy'],
    language: 'Telugu',
    duration: '2h 20m',
    releaseDate: '2026-12-04',
    rating: 'Not Rated',
    format: '2D',
    director: 'Muralikanth Devasoth',
    poster: 'https://upload.wikimedia.org/wikipedia/en/6/67/Alias_Rukmini_poster.jpg',
    fallbackPoster: 'images/posters/velvet-monsoon.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Alias+Rukmini+Nithiin+Trailer',
    cast: ['Nithiin', 'Aafiya Sayed', 'Sai Kumar', 'Harsha Vardhan'],
    description:
      'A court stenographer moonlighting as an anonymous fiction writer faces comic marital turbulence when his wife discovers his secret books.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'Now Running'
  },
  {
    id: 'mov-110',
    title: 'Train',
    genres: ['Action', 'Thriller'],
    language: 'Tamil',
    duration: '2h 26m',
    releaseDate: '2026-12-04',
    rating: 'Not Rated',
    format: '2D / Dolby',
    director: 'Mysskin',
    poster: 'https://upload.wikimedia.org/wikipedia/en/a/a7/Train_%282026_film%29.jpg',
    fallbackPoster: 'images/posters/midnight-metro-09.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Train+Vijay+Sethupathi+Mysskin+Official+Trailer',
    cast: ['Vijay Sethupathi', 'Shruti Haasan', 'Nasser', 'Dimple Hayathi'],
    description:
      'A grief-stricken former CBCID officer must outwit heavily armed hijackers aboard a runaway train to save innocent passengers.',
    status: 'now_showing',
    isFeatured: true,
    isPopular: true,
    isRecentlyReleased: true,
    popularityRank: 4,
    bookingTrend: 'Trending'
  },
  {
    id: 'mov-111',
    title: 'Scene',
    genres: ['Action', 'Comedy', 'Thriller'],
    language: 'Tamil',
    duration: '2h 29m',
    releaseDate: '2026-11-06',
    rating: 'Not Rated',
    format: '2D',
    director: 'Jithu Madhavan',
    poster: 'https://upload.wikimedia.org/wikipedia/en/3/3b/Scene_%282026_film%29.jpg',
    fallbackPoster: 'images/posters/madras-cipher.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Scene+Suriya+Jithu+Madhavan+Official+Trailer',
    cast: ['Suriya', 'Nazriya Nazim', 'Naslen', 'Anandaraj', 'Lal'],
    description:
      'An eccentric, visually-impaired DSP is pulled back into an unfinished investigation alongside an unruly team of officers.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: true,
    isRecentlyReleased: true,
    popularityRank: 5,
    bookingTrend: 'Super Hit'
  },
  {
    id: 'mov-112',
    title: 'O.M: Operation Mole',
    genres: ['Action', 'Thriller'],
    language: 'Tamil',
    duration: '2h 58m',
    releaseDate: '2026-11-20',
    rating: 'Not Rated',
    format: '2D / Dolby',
    director: 'Rajkumar Periasamy',
    poster: 'https://upload.wikimedia.org/wikipedia/en/3/3a/O.M_Operation_Mole.jpg',
    fallbackPoster: 'images/posters/madras-cipher.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Operation+Mole+Dhanush+Mammootty+Trailer',
    cast: ['Dhanush', 'Mammootty', 'Sai Pallavi', 'Sreeleela'],
    description:
      'An IPS officer and her undercover operative infiltrate a dangerous red sandalwood smuggling syndicate across Tamil Nadu and Andhra Pradesh.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'Now Running'
  },
  {
    id: 'mov-113',
    title: 'Hello Kadhal',
    genres: ['Romance', 'Comedy', 'Drama'],
    language: 'Tamil',
    duration: '2h 05m',
    releaseDate: '2026-12-04',
    rating: 'Not Rated',
    format: '2D',
    director: 'Nikhil Muraly',
    poster: 'https://upload.wikimedia.org/wikipedia/en/a/a1/Hello_Kadhal_poster.jpg',
    fallbackPoster: 'images/posters/velvet-monsoon.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Hello+Kadhal+Arya+Trailer',
    cast: ['Arya', 'Nikhila Vimal', 'Vaishnavi Chaitanya', 'Murali Sharma'],
    description:
      'A heartfelt Tamil romantic comedy-drama tracing modern relationships, second chances, and emotional crossroads.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'Now Running'
  },
  {
    id: 'mov-114',
    title: 'Makkal Kaavalan',
    genres: ['Action', 'Drama'],
    language: 'Tamil',
    duration: '2h 27m',
    releaseDate: '2026-12-04',
    rating: 'Not Rated',
    format: '2D',
    director: 'Santhosh Kumar',
    poster: 'https://thumb.wikimedia.org/wikipedia/en/thumb/0/0b/Makkal_Kaavalan_poster.jpg/330px-Makkal_Kaavalan_poster.jpg',
    fallbackPoster: 'images/posters/madras-cipher.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Makkal+Kaavalan+Manikandan+Trailer',
    cast: ['K. Manikandan', 'Divya Sripada', 'Vagai Chandrasekar'],
    description:
      'Produced by Pa. Ranjith and Birla Studios, this acclaimed Tamil action drama follows a principled young man standing up for justice.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'Critics Praise'
  },
  {
    id: 'mov-115',
    title: 'Arivu',
    genres: ['Drama'],
    language: 'Tamil',
    duration: '2h 11m',
    releaseDate: '2026-12-11',
    rating: 'Not Rated',
    format: '2D',
    director: 'Sathyasiva',
    poster: 'https://upload.wikimedia.org/wikipedia/en/e/ef/Arivu_film_poster.jpg',
    fallbackPoster: 'images/posters/silent-harbor.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Arivu+2026+Tamil+Movie+Trailer',
    cast: ['Vijay Kumar', 'Anandhi', 'I. M. Vijayan', 'Singampuli'],
    description:
      'Posted to a remote village where girls are barred from schooling, a determined teacher secretly builds a classroom to spark change.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'New Release'
  },
  {
    id: 'mov-116',
    title: 'Bouma',
    genres: ['Mystery', 'Thriller'],
    language: 'Malayalam',
    duration: '1h 55m',
    releaseDate: '2026-11-12',
    rating: 'Not Rated',
    format: '2D',
    director: 'Rejin S. Babu',
    poster: 'https://upload.wikimedia.org/wikipedia/en/4/40/Bouma_Malayalam_Movie_Poster.jpg',
    fallbackPoster: 'images/posters/silent-harbor.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Bouma+Malayalam+Movie+Trailer',
    cast: ['Sagar Surya', 'Dileesh Pothan', 'Vineeth', 'Revathi Sarma'],
    description:
      'A Malayalam gothic mystery thriller shrouded in folklore, family secrets, and eerie nocturnal suspense.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'Now Running'
  },
  {
    id: 'mov-117',
    title: 'Hail Mary',
    genres: ['Thriller', 'Drama', 'Mystery'],
    language: 'Malayalam',
    duration: '2h 32m',
    releaseDate: '2026-11-26',
    rating: 'Not Rated',
    format: '2D',
    director: 'Vishnu Revikumar',
    poster: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Hail_Mary_Movie_Malayalam_Poster.jpg/330px-Hail_Mary_Movie_Malayalam_Poster.jpg',
    fallbackPoster: 'images/posters/silent-harbor.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Hail+Mary+2026+Malayalam+Trailer',
    cast: ['Kunchacko Boban', 'Suraj Venjaramoodu', 'Vinay Forrt', 'Anu Sithara'],
    description:
      'Based on a story by G. R. Indugopan, this gripping crime mystery follows overlapping investigations and moral dilemmas in Kerala.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'Now Running'
  },
  {
    id: 'mov-118',
    title: 'Toxic: A Fairy Tale for Grown-Ups',
    genres: ['Thriller', 'Drama'],
    language: 'Kannada',
    duration: '3h 14m',
    releaseDate: '2026-08-26',
    rating: 'Not Rated',
    format: '2D / Dolby',
    director: 'Geetu Mohandas',
    poster: 'https://thumb.wikimedia.org/wikipedia/en/thumb/0/0b/Toxic-_A_Fairy_Tale_for_Grown-Ups_poster.jpg/330px-Toxic-_A_Fairy_Tale_for_Grown-Ups_poster.jpg',
    fallbackPoster: 'images/posters/deccan-protocol.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Toxic+Yash+Geetu+Mohandas+Official+Trailer',
    cast: ['Yash', 'Kiara Advani', 'Nayanthara', 'Huma Qureshi', 'Rukmini Vasanth'],
    description:
      'Shot simultaneously in Kannada and English, this stylized gangster psychological thriller stars Yash in dual roles.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: true,
    isRecentlyReleased: false,
    popularityRank: 8,
    bookingTrend: 'Popular in Karnataka'
  },
  {
    id: 'mov-119',
    title: 'The Hunger Games: Sunrise on the Reaping',
    genres: ['Sci-Fi', 'Action', 'Adventure'],
    language: 'English',
    duration: '2h 38m',
    releaseDate: '2026-11-20',
    rating: 'Not Rated',
    format: 'IMAX 2D',
    director: 'Francis Lawrence',
    poster: 'https://upload.wikimedia.org/wikipedia/en/d/da/The_Hunger_Games_-_Sunrise_on_the_Reaping_poster.jpg',
    fallbackPoster: 'images/posters/astral-odyssey.svg',
    trailerUrl: 'https://www.youtube.com/@LionsgateMovies',
    cast: ['Joseph Zada', 'Ralph Fiennes', 'Jesse Plemons', 'Elle Fanning', 'Maya Hawke'],
    description:
      'Set during the 50th Hunger Games, Suzanne Collins’ prequel follows a young Haymitch Abernathy fighting for survival in the Second Quarter Quell.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: true,
    isRecentlyReleased: true,
    popularityRank: 7,
    bookingTrend: 'Global Box Office Hit'
  },
  {
    id: 'mov-120',
    title: 'Focker In-Law',
    genres: ['Comedy'],
    language: 'English',
    duration: '1h 45m',
    releaseDate: '2026-11-25',
    rating: 'Not Rated',
    format: '2D',
    director: 'John Hamburg',
    poster: 'https://upload.wikimedia.org/wikipedia/en/3/33/Focker_In-Law_poster.jpg',
    fallbackPoster: 'images/posters/laughing-room-7.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Focker+In-Law+2026+Official+Trailer',
    cast: ['Robert De Niro', 'Ben Stiller', 'Owen Wilson', 'Ariana Grande'],
    description:
      'The fourth chapter in the Meet the Parents comedy series brings Robert De Niro and Ben Stiller back together with chaotic new family additions.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'Comedy Pick'
  },
  {
    id: 'mov-121',
    title: 'Hexed',
    genres: ['Animation', 'Adventure'],
    language: 'English',
    duration: '1h 43m',
    releaseDate: '2026-11-25',
    rating: 'Not Rated',
    format: '3D / 2D',
    director: 'Jason Hand, Fawn Veerasunthorn',
    poster: 'https://upload.wikimedia.org/wikipedia/en/7/72/Hexed_poster.jpg',
    fallbackPoster: 'images/posters/neon-pixel-quest.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Disney+Hexed+2026+Official+Trailer',
    cast: ['Hailee Steinfeld', 'Rashida Jones', 'Jodie Foster', 'Walton Goggins'],
    description:
      'Walt Disney Animation Studios’ supernatural fantasy follows teenager Billie Doe as newly discovered magic sweeps her into a hidden world of witches.',
    status: 'now_showing',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: true,
    popularityRank: null,
    bookingTrend: 'Family Favorite'
  },
  {
    id: 'mov-122',
    title: 'Avengers: Doomsday',
    genres: ['Action', 'Sci-Fi', 'Adventure'],
    language: 'English',
    duration: '2h 30m',
    releaseDate: '2026-12-18',
    rating: 'Upcoming',
    format: 'IMAX 3D',
    director: 'Anthony Russo, Joe Russo',
    poster: 'https://upload.wikimedia.org/wikipedia/en/e/ee/Avengers_Doomsday_poster.jpg',
    fallbackPoster: 'images/posters/crimson-horizon.svg',
    trailerUrl: 'https://www.youtube.com/marvel',
    cast: ['Robert Downey Jr.', 'Pedro Pascal', 'Vanessa Kirby', 'Chris Hemsworth', 'Anthony Mackie'],
    description:
      'The Avengers, Fantastic Four, Wakandans, and X-Men unite across universes to confront Victor von Doom amidst a multiversal collapse.',
    status: 'upcoming',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: false,
    popularityRank: null,
    bookingTrend: 'Releasing Dec 17–18'
  },
  {
    id: 'mov-123',
    title: 'Dune: Part Three',
    genres: ['Sci-Fi', 'Drama', 'Adventure'],
    language: 'English',
    duration: '2h 30m',
    releaseDate: '2026-12-18',
    rating: 'Upcoming',
    format: 'IMAX 2D',
    director: 'Denis Villeneuve',
    poster: 'https://upload.wikimedia.org/wikipedia/en/7/7b/Dune_Part_Three_poster.jpg',
    fallbackPoster: 'images/posters/astral-odyssey.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Dune+Part+Three+2026+Official+Trailer',
    cast: ['Timothée Chalamet', 'Zendaya', 'Florence Pugh', 'Robert Pattinson', 'Rebecca Ferguson'],
    description:
      'Adapting Frank Herbert’s Dune Messiah, Emperor Paul Atreides faces mounting political insurgency and haunting visions across the Imperium.',
    status: 'upcoming',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: false,
    popularityRank: null,
    bookingTrend: 'Releasing Dec 18'
  },
  {
    id: 'mov-124',
    title: 'King',
    genres: ['Action', 'Thriller'],
    language: 'Hindi',
    duration: 'TBA',
    releaseDate: '2026-12-24',
    rating: 'Upcoming',
    format: 'IMAX 2D',
    director: 'Siddharth Anand',
    poster: 'https://upload.wikimedia.org/wikipedia/en/f/fd/King_%28Hindi_film%29.jpg',
    fallbackPoster: 'images/posters/crimson-horizon.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=King+Shah+Rukh+Khan+2026+Official+Trailer',
    cast: ['Shah Rukh Khan', 'Suhana Khan', 'Deepika Padukone', 'Abhishek Bachchan', 'Anil Kapoor'],
    description:
      'Directed by Siddharth Anand, this Christmas action thriller brings Shah Rukh Khan and Suhana Khan together in a high-stakes underworld showdown.',
    status: 'upcoming',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: false,
    popularityRank: null,
    bookingTrend: 'Christmas Release'
  },
  {
    id: 'mov-125',
    title: 'Athimanoharam',
    genres: ['Drama', 'Mystery'],
    language: 'Malayalam',
    duration: '3h 07m',
    releaseDate: '2026-12-24',
    rating: 'Upcoming',
    format: '2D',
    director: 'Tharun Moorthy',
    poster: 'https://upload.wikimedia.org/wikipedia/en/1/14/Athimanoharam_Movie_Official_Poster.jpg',
    fallbackPoster: 'images/posters/silent-harbor.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Athimanoharam+Mohanlal+Official+Trailer',
    cast: ['Mohanlal', 'Meera Jasmine', 'Jagadish', 'Siddique', 'Namitha Pramod'],
    description:
      'Mohanlal portrays Sub-Inspector T. S. Lovelajan in Tharun Moorthy’s Malayalam family drama and police procedural releasing for Christmas.',
    status: 'upcoming',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: false,
    popularityRank: null,
    bookingTrend: 'Christmas Release'
  },
  {
    id: 'mov-126',
    title: 'Jumanji: Open World',
    genres: ['Action', 'Adventure', 'Comedy'],
    language: 'English',
    duration: 'TBA',
    releaseDate: '2026-12-25',
    rating: 'Upcoming',
    format: '3D / IMAX',
    director: 'Jake Kasdan',
    poster: 'https://upload.wikimedia.org/wikipedia/en/1/1d/Jumanji_Open_World_poster.jpg',
    fallbackPoster: 'images/posters/neon-pixel-quest.svg',
    trailerUrl: 'https://www.youtube.com/results?search_query=Jumanji+Open+World+2026+Trailer',
    cast: ['Dwayne Johnson', 'Jack Black', 'Kevin Hart', 'Karen Gillan', 'Awkwafina'],
    description:
      'The fifth and final installment in the Jumanji film series reunites the cast for a high-stakes holiday adventure.',
    status: 'upcoming',
    isFeatured: false,
    isPopular: false,
    isRecentlyReleased: false,
    popularityRank: null,
    bookingTrend: 'Christmas Week'
  }
];

/**
 * Shared Movie Store backed by localStorage (`movieMagic_movies_v1`).
 * Protects existing records with automatic pre-migration backups,
 * non-destructive merging, strict validation, and duplicate prevention.
 */
window.MovieMagicMovieStore = (function () {
  const STORAGE_KEY = window.MOVIE_MAGIC_CONFIG.storageKey;
  const BACKUP_KEY = window.MOVIE_MAGIC_CONFIG.backupStorageKey;
  const VERSION_KEY = window.MOVIE_MAGIC_CONFIG.catalogVersionKey;
  const CURRENT_CATALOG_VERSION = window.MOVIE_MAGIC_CONFIG.catalogVersion;

  function cloneMovies(list) {
    return JSON.parse(JSON.stringify(list));
  }

  function normalizeTitleKey(movie) {
    const title = String((movie && movie.title) || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ');
    const lang = String((movie && movie.language) || '')
      .trim()
      .toLowerCase();
    return `${title}::${lang}`;
  }

  function deduplicateMovies(list) {
    const seenIds = new Set();
    const seenTitleLang = new Set();
    const result = [];

    (Array.isArray(list) ? list : []).forEach((item) => {
      if (!item || !item.id || !item.title) return;
      const idKey = String(item.id).trim();
      const titleKey = normalizeTitleKey(item);
      if (seenIds.has(idKey) || seenTitleLang.has(titleKey)) {
        return;
      }
      seenIds.add(idKey);
      seenTitleLang.add(titleKey);
      result.push(item);
    });
    return result;
  }

  function normalizeMovie(movie) {
    const releaseDate = String(movie.releaseDate || '').trim();
    const status = movie.status === 'upcoming' ? 'upcoming' : 'now_showing';
    return {
      ...movie,
      id: String(movie.id || '').trim(),
      title: String(movie.title || '').trim(),
      genres: Array.isArray(movie.genres)
        ? movie.genres.map((g) => String(g).trim()).filter(Boolean)
        : String(movie.genres || '')
            .split(',')
            .map((g) => g.trim())
            .filter(Boolean),
      cast: Array.isArray(movie.cast)
        ? movie.cast.map((c) => String(c).trim()).filter(Boolean)
        : String(movie.cast || '')
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean),
      language: String(movie.language || '').trim() || 'English',
      duration: String(movie.duration || '').trim() || 'TBA',
      releaseDate,
      rating: String(movie.rating || '').trim() || (status === 'upcoming' ? 'Upcoming' : 'Not Rated'),
      format: movie.format || '2D',
      director: String(movie.director || '').trim(),
      trailerUrl: String(movie.trailerUrl || '').trim(),
      fallbackPoster: movie.fallbackPoster || 'images/posters/crimson-horizon.svg',
      status,
      isFeatured: Boolean(movie.isFeatured),
      isPopular: Boolean(movie.isPopular),
      isRecentlyReleased:
        typeof movie.isRecentlyReleased === 'boolean'
          ? movie.isRecentlyReleased
          : status === 'now_showing' && releaseDate >= '2026-11-01',
      popularityRank: movie.popularityRank ?? null,
      bookingTrend:
        movie.bookingTrend ||
        (status === 'upcoming' ? 'Coming Soon' : 'Now Running')
    };
  }

  function validateMovieList(moviesList) {
    if (!Array.isArray(moviesList) || moviesList.length === 0) {
      throw new Error('Refusing to save an empty or invalid movie list.');
    }
    moviesList.forEach((m) => {
      if (!m || !m.id || !m.title) {
        throw new Error('Every movie record must include a valid id and title.');
      }
    });
  }

  function backupExistingStore(reason = 'auto-backup') {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) return null;

      const snapshot = {
        reason,
        backedUpAt: new Date().toISOString(),
        origin: window.location.origin,
        count: parsed.length,
        movies: parsed
      };
      localStorage.setItem(BACKUP_KEY, JSON.stringify(snapshot));
      return snapshot;
    } catch {
      return null;
    }
  }

  function getBackupSnapshot() {
    try {
      const raw = localStorage.getItem(BACKUP_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function seedDefaultMovies() {
    const initial = deduplicateMovies(
      cloneMovies(window.MOVIE_MAGIC_DEMO_MOVIES || []).map(normalizeMovie)
    );
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      localStorage.setItem(VERSION_KEY, CURRENT_CATALOG_VERSION);
    } catch {
      // Ignore storage write failure in restricted contexts
    }
    return initial;
  }

  function mergeNonDestructively(existingList, incomingList) {
    const normalizedExisting = (Array.isArray(existingList) ? existingList : [])
      .filter((m) => m && m.id && m.title)
      .map(normalizeMovie);
    const normalizedIncoming = (Array.isArray(incomingList) ? incomingList : [])
      .filter((m) => m && m.id && m.title)
      .map(normalizeMovie);

    // Existing records always stay first & untouched; incoming records fill only missing entries
    return deduplicateMovies([...normalizedExisting, ...normalizedIncoming]);
  }

  function ensureSafeCatalogMigration() {
    try {
      let raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const legacyRaw = localStorage.getItem('screenSquad_movies_v1');
        if (legacyRaw) {
          raw = legacyRaw;
          localStorage.setItem(STORAGE_KEY, legacyRaw);
        } else {
          return seedDefaultMovies();
        }
      }

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return seedDefaultMovies();
      }

      const storedVersion = localStorage.getItem(VERSION_KEY);
      if (storedVersion !== CURRENT_CATALOG_VERSION) {
        backupExistingStore(`pre-migration-${storedVersion || 'legacy'}`);
        const merged = mergeNonDestructively(
          parsed,
          cloneMovies(window.MOVIE_MAGIC_DEMO_MOVIES || [])
        );
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        localStorage.setItem(VERSION_KEY, CURRENT_CATALOG_VERSION);
        return merged;
      }

      return deduplicateMovies(parsed.map(normalizeMovie));
    } catch {
      return seedDefaultMovies();
    }
  }

  function getMovies() {
    return ensureSafeCatalogMigration();
  }

  function saveMovies(moviesList) {
    const clean = deduplicateMovies(moviesList.map(normalizeMovie));
    validateMovieList(clean);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    return clean;
  }

  function generateNextMovieId(moviesList) {
    const list = Array.isArray(moviesList) ? moviesList : getMovies();
    let maxNum = 100;
    list.forEach((m) => {
      const match = /^mov-(\d+)$/i.exec(String(m.id || ''));
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    return `mov-${String(maxNum + 1).padStart(3, '0')}`;
  }

  function getMovieById(id) {
    return getMovies().find((m) => m.id === id) || null;
  }

  function addMovie(movieInput) {
    const movies = getMovies();
    const candidate = normalizeMovie({
      ...movieInput,
      id:
        movieInput.id && !movies.some((m) => m.id === movieInput.id)
          ? movieInput.id
          : generateNextMovieId(movies)
    });

    const titleKey = normalizeTitleKey(candidate);
    if (movies.some((m) => normalizeTitleKey(m) === titleKey)) {
      throw new Error(`"${candidate.title}" (${candidate.language}) already exists in the catalog.`);
    }

    const updated = saveMovies([candidate, ...movies]);
    return { movie: candidate, movies: updated };
  }

  function updateMovie(id, updates) {
    const movies = getMovies();
    const index = movies.findIndex((m) => m.id === id);
    if (index === -1) {
      throw new Error(`Movie "${id}" not found.`);
    }

    const updatedMovie = normalizeMovie({
      ...movies[index],
      ...updates,
      id
    });
    movies[index] = updatedMovie;
    const updatedList = saveMovies(movies);
    return { movie: updatedMovie, movies: updatedList };
  }

  function deleteMovie(id) {
    const movies = getMovies();
    const target = movies.find((m) => m.id === id);
    if (!target) {
      throw new Error(`Movie "${id}" not found.`);
    }
    const remaining = movies.filter((m) => m.id !== id);
    if (remaining.length === 0) {
      throw new Error('At least one movie must remain in the catalog.');
    }
    backupExistingStore(`pre-delete-${id}`);
    const updatedList = saveMovies(remaining);
    return { deleted: target, movies: updatedList };
  }

  function updateMovieStatus(id, nextStatus) {
    return updateMovie(id, {
      status: nextStatus === 'upcoming' ? 'upcoming' : 'now_showing',
      bookingTrend: nextStatus === 'upcoming' ? 'Coming Soon' : 'Now Running'
    });
  }

  function mergeCatalogUpdates() {
    backupExistingStore('manual-catalog-merge');
    const existing = getMovies();
    const beforeCount = existing.length;
    const merged = mergeNonDestructively(
      existing,
      cloneMovies(window.MOVIE_MAGIC_DEMO_MOVIES || [])
    );
    saveMovies(merged);
    return {
      addedCount: Math.max(0, merged.length - beforeCount),
      totalCount: merged.length,
      movies: merged
    };
  }

  function exportCatalogJson() {
    const movies = getMovies();
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        origin: window.location.origin,
        storageKey: STORAGE_KEY,
        catalogVersion: CURRENT_CATALOG_VERSION,
        count: movies.length,
        movies
      },
      null,
      2
    );
  }

  function importMoviesMerge(input) {
    const parsed = typeof input === 'string' ? JSON.parse(input) : input;
    const incoming = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed && parsed.movies)
      ? parsed.movies
      : null;

    if (!incoming || incoming.length === 0) {
      throw new Error('Backup JSON does not contain a valid non-empty movies array.');
    }

    backupExistingStore('pre-json-import');
    const existing = getMovies();
    const beforeCount = existing.length;
    const merged = mergeNonDestructively(existing, incoming);
    saveMovies(merged);
    return {
      addedCount: Math.max(0, merged.length - beforeCount),
      totalCount: merged.length,
      movies: merged
    };
  }

  function resetToDemoDefaults() {
    backupExistingStore('pre-reset');
    return seedDefaultMovies();
  }

  return {
    STORAGE_KEY,
    BACKUP_KEY,
    getMovies,
    saveMovies,
    generateNextMovieId,
    getMovieById,
    addMovie,
    updateMovie,
    deleteMovie,
    updateMovieStatus,
    mergeCatalogUpdates,
    exportCatalogJson,
    importMoviesMerge,
    backupExistingStore,
    getBackupSnapshot,
    resetToDemoDefaults
  };
})();

/**
 * MOVIE MAGIC - Theatres, Showtimes & Seating Configuration
 * ---------------------------------------------------------------------------
 * IMPORTANT:
 * - Temporary demo theatre/showtime data and sample unavailable seat maps
 *   are kept strictly separate from real backend availability.
 * - When the Python Flask + Boto3 + DynamoDB backend is connected, switch
 *   MOVIE_MAGIC_API_CONFIG.mode to 'FLASK_API' and point apiBaseUrl
 *   to your backend service.
 */
window.MOVIE_MAGIC_API_CONFIG = {
  mode: 'AUTO', // 'AUTO' | 'DEMO_PREVIEW' | 'FLASK_API'
  apiBaseUrl: 'http://localhost:8080/api/v1',
  snacksPageUrl: 'snacks.html',
  paymentPageUrl: 'payment.html',
  maxSeatsPerBooking: 8,
  currencySymbol: '₹',
  holdDurationSeconds: 300,
  convenienceFeePerTicket: 0,
  taxPercent: 0
};

window.MOVIE_MAGIC_DEMO_THEATRES = {
  Hyderabad: [
    {
      id: 'tht-hyd-01',
      name: 'PVR Icon: Banjara Hills',
      area: 'Road No. 12, Banjara Hills',
      screenName: 'Audi 01 • Laser IMAX',
      showtimes: ['10:30 AM', '01:45 PM', '05:15 PM', '08:45 PM']
    },
    {
      id: 'tht-hyd-02',
      name: 'AMB Cinemas: Gachibowli',
      area: 'Kondapur Main Road',
      screenName: 'Screen 03 • Dolby Atmos',
      showtimes: ['11:15 AM', '02:30 PM', '06:00 PM', '09:30 PM']
    },
    {
      id: 'tht-hyd-03',
      name: 'INOX: Prism Mall',
      area: 'Financial District',
      screenName: 'Audi 02 • 4K Projection',
      showtimes: ['12:00 PM', '03:20 PM', '06:50 PM', '10:15 PM']
    }
  ],
  Bengaluru: [
    {
      id: 'tht-blr-01',
      name: 'PVR: Orion Mall',
      area: 'Rajajinagar',
      screenName: 'Audi 01 • IMAX',
      showtimes: ['10:15 AM', '01:30 PM', '05:00 PM', '08:30 PM']
    },
    {
      id: 'tht-blr-02',
      name: 'INOX: Garuda Mall',
      area: 'Magrath Road',
      screenName: 'Screen 04 • Dolby Atmos',
      showtimes: ['11:45 AM', '03:00 PM', '06:30 PM', '09:45 PM']
    }
  ],
  Mumbai: [
    {
      id: 'tht-mum-01',
      name: 'PVR Icon: Phoenix Palladium',
      area: 'Lower Parel',
      screenName: 'Audi 02 • Laser 4K',
      showtimes: ['10:45 AM', '02:00 PM', '05:30 PM', '09:00 PM']
    },
    {
      id: 'tht-mum-02',
      name: 'INOX: Megaplex Inorbit',
      area: 'Malad West',
      screenName: 'Screen 01 • IMAX',
      showtimes: ['11:30 AM', '02:45 PM', '06:15 PM', '09:30 PM']
    }
  ],
  'Delhi NCR': [
    {
      id: 'tht-del-01',
      name: 'PVR Director’s Cut: Ambience',
      area: 'Vasant Kunj',
      screenName: 'Audi 01 • Luxe',
      showtimes: ['11:00 AM', '02:15 PM', '05:45 PM', '09:15 PM']
    },
    {
      id: 'tht-del-02',
      name: 'INOX: Nehru Place',
      area: 'South Delhi',
      screenName: 'Screen 02 • Dolby Atmos',
      showtimes: ['10:30 AM', '01:50 PM', '05:10 PM', '08:40 PM']
    }
  ],
  Chennai: [
    {
      id: 'tht-chn-01',
      name: 'SPI Palazzo: Nexus Vijaya',
      area: 'Vadapalani',
      screenName: 'Audi 01 • IMAX',
      showtimes: ['10:20 AM', '01:40 PM', '05:05 PM', '08:35 PM']
    },
    {
      id: 'tht-chn-02',
      name: 'PVR: VR Chennai',
      area: 'Anna Nagar',
      screenName: 'Screen 03 • Dolby Atmos',
      showtimes: ['11:30 AM', '02:55 PM', '06:20 PM', '09:40 PM']
    }
  ]
};

window.MOVIE_MAGIC_SEAT_LAYOUT = {
  categories: [
    {
      id: 'regular',
      label: 'Regular',
      price: 180,
      rows: ['A', 'B', 'C', 'D'],
      seatsPerRow: 12,
      aisleAfter: [6],
      description: 'Front & mid-front rows with clear screen angle'
    },
    {
      id: 'premium',
      label: 'Premium',
      price: 260,
      rows: ['E', 'F', 'G', 'H'],
      seatsPerRow: 14,
      aisleAfter: [7],
      description: 'Center-sweet-spot stadium seating & acoustic balance'
    },
    {
      id: 'recliner',
      label: 'Recliner',
      price: 420,
      rows: ['I', 'J'],
      seatsPerRow: 10,
      aisleAfter: [5],
      description: 'Extra-wide motorized loungers in the rear balcony'
    }
  ],
  /*
   * Temporary UI-preview sample unavailable seats (strictly demo placeholders).
   * Never persisted as real bookings; replaced by GET /shows/{showtimeId}/seats
   * when Flask + DynamoDB backend is active.
   */
  demoSampleUnavailableBySlot: {
    0: ['A5', 'A6', 'B6', 'B7', 'C4', 'C5', 'E7', 'E8', 'F6', 'F7', 'F8', 'G5', 'I4', 'I5', 'J6'],
    1: ['A3', 'A4', 'B8', 'B9', 'D5', 'D6', 'E4', 'E5', 'F7', 'F8', 'G8', 'G9', 'H6', 'I6', 'J5', 'J6'],
    2: ['B4', 'B5', 'C7', 'C8', 'D6', 'D7', 'E6', 'E7', 'E8', 'F9', 'F10', 'G6', 'G7', 'H7', 'H8', 'I3', 'I4', 'J7', 'J8'],
    3: ['A7', 'A8', 'C6', 'C7', 'D4', 'D5', 'E8', 'E9', 'F5', 'F6', 'G7', 'G8', 'H5', 'H6', 'I5', 'I6', 'J4', 'J5']
  }
};

/**
 * MOVIE MAGIC - Structured Snacks & Beverages Menu Catalog
 * ---------------------------------------------------------------------------
 * Single source of truth for offline/fallback preview mode matching MySQL `snacks`.
 */
window.MOVIE_MAGIC_SNACK_CATEGORIES = [
  { id: 'popcorn', name: 'Popcorn', tagline: 'Freshly popped theatre classics & gourmet tubs', displayOrder: 1 },
  { id: 'beverages', name: 'Beverages', tagline: 'Chilled fountain drinks, sodas & bottled water', displayOrder: 2 },
  { id: 'snacks', name: 'Snacks', tagline: 'Crispy fries, loaded nachos, sandwiches & burgers', displayOrder: 3 },
  { id: 'pizza', name: 'Pizza', tagline: 'Hot stone-baked pizzas fresh from the oven', displayOrder: 4 },
  { id: 'combos', name: 'Combos', tagline: 'Curated cinema meal bundles with instant savings', displayOrder: 5 }
];

window.MOVIE_MAGIC_SNACKS_CATALOG = [
  // Popcorn
  {
    id: 'snk-pop-01',
    categoryId: 'popcorn',
    name: 'Classic Salted Popcorn',
    description: 'Light, airy kernels popped in golden oil with classic sea salt seasoning.',
    price: 180,
    imageUrl: 'images/snacks/classic-popcorn.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: true,
    badge: 'Bestseller',
    servingInfo: 'Regular 180g',
    displayOrder: 1
  },
  {
    id: 'snk-pop-02',
    categoryId: 'popcorn',
    name: 'Butter Popcorn',
    description: 'Warm theatre-style popcorn tossed in rich melted creamery butter.',
    price: 210,
    imageUrl: 'images/snacks/classic-popcorn.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: true,
    badge: 'Classic Hit',
    servingInfo: 'Medium 220g',
    displayOrder: 2
  },
  {
    id: 'snk-pop-03',
    categoryId: 'popcorn',
    name: 'Cheese Popcorn',
    description: 'Crunchy golden popcorn coated in sharp aged cheddar seasoning.',
    price: 230,
    imageUrl: 'images/snacks/cheese-caramel-popcorn.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: false,
    badge: 'Fan Favourite',
    servingInfo: 'Medium 220g',
    displayOrder: 3
  },
  {
    id: 'snk-pop-04',
    categoryId: 'popcorn',
    name: 'Caramel Popcorn',
    description: 'Hand-kettle glazed popcorn coated in rich amber butter caramel.',
    price: 240,
    imageUrl: 'images/snacks/cheese-caramel-popcorn.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: false,
    badge: 'Sweet Crunch',
    servingInfo: 'Medium 230g',
    displayOrder: 4
  },
  {
    id: 'snk-pop-05',
    categoryId: 'popcorn',
    name: 'Large Family Popcorn',
    description: 'Jumbo sharing tub of freshly popped salted or buttered theatre popcorn.',
    price: 360,
    imageUrl: 'images/snacks/classic-popcorn.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: true,
    badge: 'Sharing Tub',
    servingInfo: 'Jumbo 400g',
    displayOrder: 5
  },

  // Beverages
  {
    id: 'snk-bev-01',
    categoryId: 'beverages',
    name: 'Coca-Cola',
    description: 'Ice-cold sparkling Coca-Cola served crisp with chilled ice.',
    price: 100,
    imageUrl: 'images/snacks/cola-drinks.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: true,
    badge: 'Chilled',
    servingInfo: 'Large 450 ml',
    displayOrder: 6
  },
  {
    id: 'snk-bev-02',
    categoryId: 'beverages',
    name: 'Pepsi',
    description: 'Refreshing fountain Pepsi poured icy cold in an insulated cinema cup.',
    price: 100,
    imageUrl: 'images/snacks/cola-drinks.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: false,
    badge: 'Ice Cold',
    servingInfo: 'Large 450 ml',
    displayOrder: 7
  },
  {
    id: 'snk-bev-03',
    categoryId: 'beverages',
    name: 'Sprite',
    description: 'Crisp, clear lemon-lime soda fizz served over crystal ice.',
    price: 100,
    imageUrl: 'images/snacks/lime-water-drinks.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: false,
    badge: 'Refreshing',
    servingInfo: 'Large 450 ml',
    displayOrder: 8
  },
  {
    id: 'snk-bev-04',
    categoryId: 'beverages',
    name: 'Fresh Lime Soda',
    description: 'Sparkling chilled soda muddled with tangy fresh lime juice & mint.',
    price: 120,
    imageUrl: 'images/snacks/lime-water-drinks.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: true,
    badge: 'House Fresh',
    servingInfo: '400 ml Glass',
    displayOrder: 9
  },
  {
    id: 'snk-bev-05',
    categoryId: 'beverages',
    name: 'Mineral Water',
    description: 'Chilled sealed natural mineral drinking water bottle.',
    price: 40,
    imageUrl: 'images/snacks/lime-water-drinks.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: false,
    badge: 'Sealed Bottle',
    servingInfo: '750 ml',
    displayOrder: 10
  },

  // Snacks
  {
    id: 'snk-snk-01',
    categoryId: 'snacks',
    name: 'French Fries',
    description: 'Crispy golden skin-on potato fries dusted with sea salt & peri-peri dip.',
    price: 140,
    imageUrl: 'images/snacks/fries-nachos.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: false,
    badge: 'Hot & Crispy',
    servingInfo: '180g Serve',
    displayOrder: 11
  },
  {
    id: 'snk-snk-02',
    categoryId: 'snacks',
    name: 'Nachos with Cheese',
    description: 'Crunchy stone-ground corn nachos served with warm cheddar sauce & jalapenos.',
    price: 150,
    imageUrl: 'images/snacks/fries-nachos.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: true,
    badge: 'Bestseller',
    servingInfo: '160g + Dip',
    displayOrder: 12
  },
  {
    id: 'snk-snk-03',
    categoryId: 'snacks',
    name: 'Veg Sandwich',
    description: 'Toasted multigrain club sandwich layered with spiced veggies, cheese & mint mayo.',
    price: 160,
    imageUrl: 'images/snacks/burgers-sandwich.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: false,
    badge: 'Fresh Grill',
    servingInfo: '2 Cut Halves',
    displayOrder: 13
  },
  {
    id: 'snk-snk-04',
    categoryId: 'snacks',
    name: 'Chicken Burger',
    description: 'Crispy herb-spiced chicken fillet with melted cheddar and smoky slaw on brioche.',
    price: 220,
    imageUrl: 'images/snacks/burgers-sandwich.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: false,
    available: true,
    popular: true,
    badge: 'Chef Special',
    servingInfo: 'Single Patty',
    displayOrder: 14
  },
  {
    id: 'snk-snk-05',
    categoryId: 'snacks',
    name: 'Veg Burger',
    description: 'Golden crispy veg & herb patty with melted cheese, lettuce, and house sauce.',
    price: 180,
    imageUrl: 'images/snacks/burgers-sandwich.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: false,
    badge: 'Popular Bite',
    servingInfo: 'Single Patty',
    displayOrder: 15
  },

  // Pizza
  {
    id: 'snk-piz-01',
    categoryId: 'pizza',
    name: 'Margherita Pizza',
    description: 'Classic hand-stretched crust topped with San Marzano tomato sauce, mozzarella & basil.',
    price: 240,
    imageUrl: 'images/snacks/pizza.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: true,
    badge: 'Oven Fresh',
    servingInfo: '8-inch Personal',
    displayOrder: 16
  },
  {
    id: 'snk-piz-02',
    categoryId: 'pizza',
    name: 'Cheese Pizza',
    description: 'Extra-molten blend of mozzarella, cheddar & herb butter on crisp baked dough.',
    price: 270,
    imageUrl: 'images/snacks/pizza.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: false,
    badge: 'Extra Cheese',
    servingInfo: '8-inch Personal',
    displayOrder: 17
  },
  {
    id: 'snk-piz-03',
    categoryId: 'pizza',
    name: 'Veg Supreme Pizza',
    description: 'Loaded with roasted bell peppers, sweet corn, black olives, onions & mozzarella.',
    price: 310,
    imageUrl: 'images/snacks/pizza.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: true,
    badge: 'Loaded Crust',
    servingInfo: '8-inch Personal',
    displayOrder: 18
  },

  // Combos
  {
    id: 'snk-cmb-01',
    categoryId: 'combos',
    name: 'Popcorn + Coca-Cola',
    description: 'Regular Classic Salted Popcorn paired with an ice-cold Large Coca-Cola.',
    price: 250,
    imageUrl: 'images/snacks/cinema-combo.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: true,
    badge: 'Save ₹30',
    servingInfo: 'Combo for 1',
    displayOrder: 19
  },
  {
    id: 'snk-cmb-02',
    categoryId: 'combos',
    name: 'Large Popcorn + 2 Drinks',
    description: 'Jumbo Family Popcorn tub paired with two chilled 450 ml fountain drinks.',
    price: 460,
    imageUrl: 'images/snacks/cinema-combo.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: true,
    badge: 'Couple Combo',
    servingInfo: 'Serves 2',
    displayOrder: 20
  },
  {
    id: 'snk-cmb-03',
    categoryId: 'combos',
    name: 'Nachos + Coca-Cola',
    description: 'Cheesy cinema nachos with jalapenos paired with an icy Large Coca-Cola.',
    price: 220,
    imageUrl: 'images/snacks/cinema-combo.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: false,
    badge: 'Save ₹30',
    servingInfo: 'Combo for 1',
    displayOrder: 21
  },
  {
    id: 'snk-cmb-04',
    categoryId: 'combos',
    name: 'Burger + Fries + Drink',
    description: 'Choice of Veg Burger with crispy French Fries and a chilled Coca-Cola.',
    price: 340,
    imageUrl: 'images/snacks/cinema-combo.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: true,
    badge: 'Full Meal',
    servingInfo: 'Save ₹80',
    displayOrder: 22
  },
  {
    id: 'snk-cmb-05',
    categoryId: 'combos',
    name: 'Family Movie Combo',
    description: 'Large Family Popcorn, Nachos with Cheese, Veg Supreme Pizza & 4 Chilled Drinks.',
    price: 690,
    imageUrl: 'images/snacks/cinema-combo.jpg',
    fallbackImageUrl: 'images/snacks/fallback-snack.svg',
    veg: true,
    available: true,
    popular: true,
    badge: 'Best Value',
    servingInfo: 'Serves 3-4',
    displayOrder: 23
  }
];
