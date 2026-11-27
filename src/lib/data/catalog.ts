import type { Agent, Apartment, Category, City, Neighborhood, Office } from "./types";

// Placeholder photos (Unsplash) — replace with real visit photos before any user test.

export const cities: City[] = [
  { id: "lisboa", name: "Lisboa", center: [-9.145, 38.731], zoom: 12.2, rules: { maxDepositMonths: 2 } },
  { id: "porto", name: "Porto", center: [-8.615, 41.152], zoom: 12.6, rules: { maxDepositMonths: 2 } },
];

export const agents: Agent[] = [
  { id: "ines", name: "Inês Costa", initials: "IC", languages: ["PT", "EN", "ES"] },
  { id: "rui", name: "Rui Almeida", initials: "RA", languages: ["PT", "EN", "FR"] },
];

export const categories: Category[] = [
  { id: "remote", slug: "remote-work", sortOrder: 1, name: { en: "For remote work", pt: "Para trabalho remoto", es: "Para teletrabajo" } },
  { id: "studios", slug: "studios", sortOrder: 2, name: { en: "Studios", pt: "Estúdios", es: "Estudios" } },
  { id: "students", slug: "students", sortOrder: 3, name: { en: "Students", pt: "Estudantes", es: "Estudiantes" } },
  { id: "families", slug: "families", sortOrder: 4, name: { en: "Families", pt: "Famílias", es: "Familias" } },
  { id: "pets", slug: "pet-friendly", sortOrder: 5, name: { en: "Pet friendly", pt: "Aceita animais", es: "Aceptan mascotas" } },
];

export const neighborhoods: Neighborhood[] = [
  { id: "arroios", cityId: "lisboa", name: "Arroios", center: [-9.135, 38.7334], image: "/placeholder/hood-1.webp", typicalT1: 1150,
    vibe: { en: "Diverse and lively, with a market and corner cafés", pt: "Diverso e animado, com mercado e cafés de bairro", es: "Diverso y animado, con mercado y cafés de barrio" } },
  { id: "campo-de-ourique", cityId: "lisboa", name: "Campo de Ourique", center: [-9.166, 38.7186], image: "/placeholder/hood-2.webp", typicalT1: 1300,
    vibe: { en: "Quiet, flat streets and small local shops", pt: "Tranquilo, ruas planas e comércio local", es: "Tranquilo, calles planas y comercio local" } },
  { id: "alvalade", cityId: "lisboa", name: "Alvalade", center: [-9.144, 38.753], image: "/placeholder/hood-3.webp", typicalT1: 1100,
    vibe: { en: "Wide avenues, parks and good schools", pt: "Avenidas largas, jardins e boas escolas", es: "Avenidas anchas, parques y buenos colegios" } },
  { id: "graca", cityId: "lisboa", name: "Graça", center: [-9.131, 38.7173], image: "/placeholder/hood-4.webp", typicalT1: 1200,
    vibe: { en: "Hilltop views and steep, charming lanes", pt: "Miradouros e ruas inclinadas com encanto", es: "Miradores y calles empinadas con encanto" } },
  { id: "estrela", cityId: "lisboa", name: "Estrela", center: [-9.16, 38.7127], image: "/placeholder/hood-estrela.webp", typicalT1: 1350,
    vibe: { en: "Garden, basilica and calm residential blocks", pt: "Jardim, basílica e quarteirões calmos", es: "Jardín, basílica y manzanas tranquilas" } },
  { id: "parque-das-nacoes", cityId: "lisboa", name: "Parque das Nações", center: [-9.094, 38.768], image: "/placeholder/hood-pdn.webp", typicalT1: 1400,
    vibe: { en: "Modern riverside, offices and long walks", pt: "Ribeirinho moderno, escritórios e passeios", es: "Ribera moderna, oficinas y paseos" } },
  { id: "bonfim", cityId: "porto", name: "Bonfim", center: [-8.596, 41.149], image: "/placeholder/hood-porto-1.webp", typicalT1: 850,
    vibe: { en: "Creative, residential and close to the centre", pt: "Criativo, residencial e perto do centro", es: "Creativo, residencial y cerca del centro" } },
  { id: "cedofeita", cityId: "porto", name: "Cedofeita", center: [-8.62, 41.153], image: "/placeholder/hood-porto-2.webp", typicalT1: 900,
    vibe: { en: "Galleries, cafés and tiled façades", pt: "Galerias, cafés e fachadas de azulejo", es: "Galerías, cafés y fachadas de azulejo" } },
];

export const offices: Office[] = [
  // Lisboa
  { id: "ulisboa", cityId: "lisboa", kind: "university", location: [-9.158, 38.752], label: { en: "Universidade de Lisboa (Cidade Universitária)", pt: "Universidade de Lisboa (Cidade Universitária)", es: "Universidade de Lisboa (Cidade Universitária)" } },
  { id: "tecnico", cityId: "lisboa", kind: "university", location: [-9.1393, 38.7368], label: { en: "Instituto Superior Técnico (Alameda)", pt: "Instituto Superior Técnico (Alameda)", es: "Instituto Superior Técnico (Alameda)" } },
  { id: "iscte", cityId: "lisboa", kind: "university", location: [-9.1531, 38.7486], label: { en: "ISCTE – University Institute of Lisbon", pt: "ISCTE – Instituto Universitário de Lisboa", es: "ISCTE – Instituto Universitário de Lisboa" } },
  { id: "nova-fcsh", cityId: "lisboa", kind: "university", location: [-9.1496, 38.7403], label: { en: "NOVA FCSH (Avenida de Berna)", pt: "NOVA FCSH (Avenida de Berna)", es: "NOVA FCSH (Avenida de Berna)" } },
  { id: "liberdade", cityId: "lisboa", kind: "work", location: [-9.145, 38.72], label: { en: "Avenida da Liberdade (city centre)", pt: "Avenida da Liberdade (centro)", es: "Avenida da Liberdade (centro)" } },
  { id: "saldanha", cityId: "lisboa", kind: "work", location: [-9.1449, 38.7345], label: { en: "Saldanha / Avenidas Novas (offices)", pt: "Saldanha / Avenidas Novas (escritórios)", es: "Saldanha / Avenidas Novas (oficinas)" } },
  { id: "oriente", cityId: "lisboa", kind: "work", location: [-9.099, 38.768], label: { en: "Parque das Nações (tech offices)", pt: "Parque das Nações (escritórios tech)", es: "Parque das Nações (oficinas tech)" } },
  { id: "alcantara", cityId: "lisboa", kind: "work", location: [-9.1783, 38.7036], label: { en: "Alcântara / LX Factory (startups)", pt: "Alcântara / LX Factory (startups)", es: "Alcântara / LX Factory (startups)" } },
  { id: "cais-sodre", cityId: "lisboa", kind: "station", location: [-9.1446, 38.7061], label: { en: "Cais do Sodré station", pt: "Estação do Cais do Sodré", es: "Estación de Cais do Sodré" } },
  // Porto
  { id: "asprela", cityId: "porto", kind: "university", location: [-8.598, 41.178], label: { en: "Universidade do Porto (Asprela)", pt: "Universidade do Porto (Asprela)", es: "Universidade do Porto (Asprela)" } },
  { id: "up-centro", cityId: "porto", kind: "university", location: [-8.6153, 41.1468], label: { en: "Universidade do Porto (Reitoria, centre)", pt: "Universidade do Porto (Reitoria, centro)", es: "Universidade do Porto (Rectorado, centro)" } },
  { id: "aliados", cityId: "porto", kind: "work", location: [-8.611, 41.148], label: { en: "Avenida dos Aliados (city centre)", pt: "Avenida dos Aliados (centro)", es: "Avenida dos Aliados (centro)" } },
  { id: "boavista", cityId: "porto", kind: "work", location: [-8.6297, 41.1579], label: { en: "Boavista (offices)", pt: "Boavista (escritórios)", es: "Boavista (oficinas)" } },
  { id: "campanha", cityId: "porto", kind: "station", location: [-8.5853, 41.1487], label: { en: "Campanhã station", pt: "Estação de Campanhã", es: "Estación de Campanhã" } },
];

const a = (x: Apartment) => x;

export const apartments: Apartment[] = [
  a({ id: "1", slug: "bright-t2-balcony-arroios", cityId: "lisboa", neighborhoodId: "arroios", location: [-9.1352, 38.7341],
    title: { en: "Bright 2-bedroom with balcony", pt: "T2 luminoso com varanda", es: "Piso de 2 hab. luminoso con balcón" },
    bedrooms: 2, areaM2: 68, price: { rent: 1300, bills: 100, internet: 50 }, depositMonths: 2, minMonths: 3, maxMonths: 12,
    availableFrom: "2027-03-01", furnished: true, petsAllowed: false, categoryIds: ["remote", "families"], featured: true, featuredOrder: 1,
    visitedOn: "2027-01-12", agentId: "ines", image: "/placeholder/apt-1.webp",
    imageAlt: { en: "Living room with a sofa and a desk by the window", pt: "Sala com sofá e secretária junto à janela", es: "Salón con sofá y escritorio junto a la ventana" } }),
  a({ id: "2", slug: "studio-near-metro-anjos", cityId: "lisboa", neighborhoodId: "arroios", location: [-9.1349, 38.7262],
    title: { en: "Studio two minutes from the metro", pt: "Estúdio a dois minutos do metro", es: "Estudio a dos minutos del metro" },
    bedrooms: 0, areaM2: 32, price: { rent: 860, bills: 70, internet: 50 }, depositMonths: 1, minMonths: 6, maxMonths: 24,
    availableFrom: "2027-02-15", furnished: true, petsAllowed: true, categoryIds: ["studios", "students", "pets"], featured: true, featuredOrder: 2,
    visitedOn: "2027-01-20", agentId: "ines", image: "/placeholder/apt-2.webp",
    imageAlt: { en: "Bright studio with plants and a sofa", pt: "Estúdio luminoso com plantas e sofá", es: "Estudio luminoso con plantas y sofá" } }),
  a({ id: "3", slug: "quiet-t1-campo-de-ourique", cityId: "lisboa", neighborhoodId: "campo-de-ourique", location: [-9.1655, 38.7192],
    title: { en: "Quiet 1-bedroom with big windows", pt: "T1 sossegado com janelas grandes", es: "Piso de 1 hab. tranquilo con ventanales" },
    bedrooms: 1, areaM2: 54, price: { rent: 1180, bills: 90, internet: 40 }, depositMonths: 2, minMonths: 6, maxMonths: 18,
    availableFrom: "2027-03-10", furnished: true, petsAllowed: true, categoryIds: ["remote", "pets"], featured: true, featuredOrder: 3,
    visitedOn: "2027-01-08", agentId: "ines", image: "/placeholder/apt-3.webp",
    imageAlt: { en: "Living room with two large windows and wooden floor", pt: "Sala com duas janelas grandes e soalho", es: "Salón con dos ventanales y suelo de madera" } }),
  a({ id: "4", slug: "family-t3-alvalade", cityId: "lisboa", neighborhoodId: "alvalade", location: [-9.1438, 38.7527],
    title: { en: "3-bedroom near the park", pt: "T3 perto do jardim", es: "Piso de 3 hab. junto al parque" },
    bedrooms: 3, areaM2: 96, price: { rent: 1750, bills: 140, internet: 50 }, depositMonths: 2, minMonths: 12, maxMonths: 24,
    availableFrom: "2027-04-01", furnished: true, petsAllowed: true, categoryIds: ["families", "pets"], featured: true, featuredOrder: 4,
    visitedOn: "2026-12-18", agentId: "rui", image: "/placeholder/apt-4.webp",
    imageAlt: { en: "Empty bright room with tall windows", pt: "Divisão luminosa com janelas altas", es: "Habitación luminosa con ventanas altas" } }),
  a({ id: "5", slug: "cosy-t1-graca", cityId: "lisboa", neighborhoodId: "graca", location: [-9.1305, 38.7168],
    title: { en: "Cosy 1-bedroom with city view", pt: "T1 acolhedor com vista", es: "Piso de 1 hab. acogedor con vistas" },
    bedrooms: 1, areaM2: 47, price: { rent: 1050, bills: 85, internet: 40 }, depositMonths: 2, minMonths: 3, maxMonths: 12,
    availableFrom: "2027-02-01", furnished: true, petsAllowed: false, categoryIds: ["remote", "students"], featured: true, featuredOrder: 5,
    visitedOn: "2027-01-15", agentId: "rui", image: "/placeholder/apt-5.webp",
    imageAlt: { en: "Bedroom with a white bed and soft light", pt: "Quarto com cama branca e luz suave", es: "Dormitorio con cama blanca y luz suave" } }),
  a({ id: "6", slug: "sunny-t2-estrela", cityId: "lisboa", neighborhoodId: "estrela", location: [-9.1598, 38.7131],
    title: { en: "Sunny 2-bedroom by the garden", pt: "T2 soalheiro junto ao jardim", es: "Piso de 2 hab. soleado junto al jardín" },
    bedrooms: 2, areaM2: 74, price: { rent: 1490, bills: 110, internet: 50 }, depositMonths: 2, minMonths: 6, maxMonths: 24,
    availableFrom: "2027-03-15", furnished: true, petsAllowed: true, categoryIds: ["families", "remote", "pets"], featured: true, featuredOrder: 6,
    visitedOn: "2027-01-22", agentId: "ines", image: "/placeholder/apt-6.webp",
    imageAlt: { en: "Sunlit room with plants", pt: "Divisão com sol e plantas", es: "Habitación con sol y plantas" } }),
  a({ id: "7", slug: "riverside-t1-parque-das-nacoes", cityId: "lisboa", neighborhoodId: "parque-das-nacoes", location: [-9.0955, 38.7652],
    title: { en: "1-bedroom by the river", pt: "T1 junto ao rio", es: "Piso de 1 hab. junto al río" },
    bedrooms: 1, areaM2: 58, price: { rent: 1290, bills: 95, internet: 40 }, depositMonths: 2, minMonths: 6, maxMonths: 24,
    availableFrom: "2027-02-20", furnished: true, petsAllowed: false, categoryIds: ["remote"], featured: false,
    visitedOn: "2027-01-05", agentId: "rui", image: "/placeholder/apt-8.webp",
    imageAlt: { en: "Room with large windows and wooden floor", pt: "Divisão com janelas grandes e soalho", es: "Habitación con ventanales y suelo de madera" } }),
  a({ id: "8", slug: "student-studio-alvalade", cityId: "lisboa", neighborhoodId: "alvalade", location: [-9.1505, 38.7555],
    title: { en: "Student studio near the university", pt: "Estúdio perto da universidade", es: "Estudio cerca de la universidad" },
    bedrooms: 0, areaM2: 28, price: { rent: 720, bills: 60, internet: 40 }, depositMonths: 1, minMonths: 6, maxMonths: 12,
    availableFrom: "2027-09-01", furnished: true, petsAllowed: false, categoryIds: ["studios", "students"], featured: false,
    visitedOn: "2026-12-02", agentId: "rui", image: "/placeholder/apt-2.webp",
    imageAlt: { en: "Bright studio with plants", pt: "Estúdio luminoso com plantas", es: "Estudio luminoso con plantas" } }),
  a({ id: "9", slug: "t2-graca-terrace", cityId: "lisboa", neighborhoodId: "graca", location: [-9.1322, 38.7189],
    title: { en: "2-bedroom with a small terrace", pt: "T2 com pequeno terraço", es: "Piso de 2 hab. con terraza pequeña" },
    bedrooms: 2, areaM2: 70, price: { rent: 1380, bills: 100, internet: 50 }, depositMonths: 2, minMonths: 6, maxMonths: 18,
    availableFrom: "2027-05-01", furnished: true, petsAllowed: true, categoryIds: ["families", "pets"], featured: false,
    visitedOn: "2027-01-28", agentId: "ines", image: "/placeholder/apt-1.webp",
    imageAlt: { en: "Living room with a sofa and a desk", pt: "Sala com sofá e secretária", es: "Salón con sofá y escritorio" } }),
  a({ id: "10", slug: "t1-bonfim", cityId: "porto", neighborhoodId: "bonfim", location: [-8.5962, 41.1492],
    title: { en: "1-bedroom in a renovated building", pt: "T1 em prédio reabilitado", es: "Piso de 1 hab. en edificio rehabilitado" },
    bedrooms: 1, areaM2: 50, price: { rent: 820, bills: 80, internet: 40 }, depositMonths: 2, minMonths: 3, maxMonths: 12,
    availableFrom: "2027-02-10", furnished: true, petsAllowed: true, categoryIds: ["remote", "pets"], featured: false,
    visitedOn: "2027-01-10", agentId: "rui", image: "/placeholder/apt-3.webp",
    imageAlt: { en: "Living room with big windows", pt: "Sala com janelas grandes", es: "Salón con ventanales" } }),
  a({ id: "11", slug: "studio-cedofeita", cityId: "porto", neighborhoodId: "cedofeita", location: [-8.6205, 41.1534],
    title: { en: "Studio on a tiled street", pt: "Estúdio numa rua de azulejos", es: "Estudio en una calle de azulejos" },
    bedrooms: 0, areaM2: 30, price: { rent: 640, bills: 60, internet: 40 }, depositMonths: 1, minMonths: 6, maxMonths: 12,
    availableFrom: "2027-03-01", furnished: true, petsAllowed: false, categoryIds: ["studios", "students"], featured: false,
    visitedOn: "2027-01-18", agentId: "rui", image: "/placeholder/apt-5.webp",
    imageAlt: { en: "Bedroom with soft light", pt: "Quarto com luz suave", es: "Dormitorio con luz suave" } }),
  a({ id: "12", slug: "t2-cedofeita", cityId: "porto", neighborhoodId: "cedofeita", location: [-8.6182, 41.1551],
    title: { en: "2-bedroom near the galleries", pt: "T2 perto das galerias", es: "Piso de 2 hab. cerca de las galerías" },
    bedrooms: 2, areaM2: 72, price: { rent: 1050, bills: 95, internet: 40 }, depositMonths: 2, minMonths: 6, maxMonths: 24,
    availableFrom: "2027-04-15", furnished: true, petsAllowed: true, categoryIds: ["families", "remote", "pets"], featured: false,
    visitedOn: "2027-01-25", agentId: "rui", image: "/placeholder/apt-6.webp",
    imageAlt: { en: "Sunlit room with plants", pt: "Divisão com sol e plantas", es: "Habitación con sol y plantas" } }),
  a({ id: "13", slug: "t1-estrela-tram-28", cityId: "lisboa", neighborhoodId: "estrela", location: [-9.1612, 38.7118],
    title: { en: "1-bedroom on the tram 28 line", pt: "T1 na linha do 28", es: "Piso de 1 hab. en la línea del tranvía 28" },
    bedrooms: 1, areaM2: 52, price: { rent: 1240, bills: 90, internet: 40 }, depositMonths: 2, minMonths: 6, maxMonths: 18,
    availableFrom: "2027-03-01", furnished: true, petsAllowed: false, categoryIds: ["remote"], featured: false,
    visitedOn: "2027-01-26", agentId: "ines", image: "/placeholder/apt-3.webp",
    imageAlt: { en: "Living room with large windows", pt: "Sala com janelas grandes", es: "Salón con ventanales" } }),
  a({ id: "14", slug: "studio-parque-das-nacoes", cityId: "lisboa", neighborhoodId: "parque-das-nacoes", location: [-9.0968, 38.7621],
    title: { en: "Studio by the Oriente station", pt: "Estúdio junto ao Oriente", es: "Estudio junto a la estación de Oriente" },
    bedrooms: 0, areaM2: 34, price: { rent: 940, bills: 70, internet: 40 }, depositMonths: 1, minMonths: 3, maxMonths: 12,
    availableFrom: "2027-02-15", furnished: true, petsAllowed: false, categoryIds: ["studios", "remote"], featured: false,
    visitedOn: "2027-01-19", agentId: "rui", image: "/placeholder/apt-2.webp",
    imageAlt: { en: "Bright studio with plants", pt: "Estúdio luminoso com plantas", es: "Estudio luminoso con plantas" } }),
  a({ id: "15", slug: "family-t3-parque-das-nacoes", cityId: "lisboa", neighborhoodId: "parque-das-nacoes", location: [-9.0938, 38.7712],
    title: { en: "3-bedroom with river view", pt: "T3 com vista rio", es: "Piso de 3 hab. con vistas al río" },
    bedrooms: 3, areaM2: 110, price: { rent: 2100, bills: 150, internet: 50 }, depositMonths: 2, minMonths: 12, maxMonths: 24,
    availableFrom: "2027-05-01", furnished: true, petsAllowed: true, categoryIds: ["families", "pets"], featured: false,
    visitedOn: "2027-01-11", agentId: "rui", image: "/placeholder/apt-4.webp",
    imageAlt: { en: "Bright room with tall windows", pt: "Divisão luminosa com janelas altas", es: "Habitación luminosa con ventanas altas" } }),
  a({ id: "16", slug: "t2-campo-de-ourique-market", cityId: "lisboa", neighborhoodId: "campo-de-ourique", location: [-9.1641, 38.7171],
    title: { en: "2-bedroom near the market", pt: "T2 perto do mercado", es: "Piso de 2 hab. cerca del mercado" },
    bedrooms: 2, areaM2: 76, price: { rent: 1520, bills: 110, internet: 50 }, depositMonths: 2, minMonths: 6, maxMonths: 24,
    availableFrom: "2027-04-01", furnished: true, petsAllowed: true, categoryIds: ["families", "pets"], featured: false,
    visitedOn: "2027-01-14", agentId: "ines", image: "/placeholder/apt-6.webp",
    imageAlt: { en: "Sunlit room with plants", pt: "Divisão com sol e plantas", es: "Habitación con sol y plantas" } }),
  a({ id: "17", slug: "studio-arroios-students", cityId: "lisboa", neighborhoodId: "arroios", location: [-9.1371, 38.7368],
    title: { en: "Student studio near Técnico", pt: "Estúdio perto do Técnico", es: "Estudio cerca del Técnico" },
    bedrooms: 0, areaM2: 26, price: { rent: 690, bills: 60, internet: 40 }, depositMonths: 1, minMonths: 9, maxMonths: 12,
    availableFrom: "2027-09-01", furnished: true, petsAllowed: false, categoryIds: ["studios", "students"], featured: false,
    visitedOn: "2027-01-29", agentId: "ines", image: "/placeholder/apt-5.webp",
    imageAlt: { en: "Bedroom with soft light", pt: "Quarto com luz suave", es: "Dormitorio con luz suave" } }),
  a({ id: "18", slug: "t1-alvalade-remote", cityId: "lisboa", neighborhoodId: "alvalade", location: [-9.1412, 38.7491],
    title: { en: "1-bedroom with a home office", pt: "T1 com escritório", es: "Piso de 1 hab. con despacho" },
    bedrooms: 1, areaM2: 60, price: { rent: 1150, bills: 90, internet: 40 }, depositMonths: 2, minMonths: 6, maxMonths: 24,
    availableFrom: "2027-03-20", furnished: true, petsAllowed: true, categoryIds: ["remote", "pets"], featured: false,
    visitedOn: "2027-01-21", agentId: "rui", image: "/placeholder/apt-8.webp",
    imageAlt: { en: "Room with large windows and wooden floor", pt: "Divisão com janelas grandes e soalho", es: "Habitación con ventanales y suelo de madera" } }),
  a({ id: "19", slug: "t2-bonfim-garden", cityId: "porto", neighborhoodId: "bonfim", location: [-8.5931, 41.1478],
    title: { en: "2-bedroom with a back garden", pt: "T2 com quintal", es: "Piso de 2 hab. con patio" },
    bedrooms: 2, areaM2: 80, price: { rent: 1080, bills: 100, internet: 40 }, depositMonths: 2, minMonths: 6, maxMonths: 24,
    availableFrom: "2027-03-15", furnished: true, petsAllowed: true, categoryIds: ["families", "pets"], featured: false,
    visitedOn: "2027-01-16", agentId: "rui", image: "/placeholder/apt-1.webp",
    imageAlt: { en: "Living room with a sofa and a desk", pt: "Sala com sofá e secretária", es: "Salón con sofá y escritorio" } }),
  a({ id: "20", slug: "studio-bonfim-campanha", cityId: "porto", neighborhoodId: "bonfim", location: [-8.5889, 41.1502],
    title: { en: "Studio near Campanhã station", pt: "Estúdio perto de Campanhã", es: "Estudio cerca de Campanhã" },
    bedrooms: 0, areaM2: 29, price: { rent: 590, bills: 55, internet: 40 }, depositMonths: 1, minMonths: 3, maxMonths: 12,
    availableFrom: "2027-02-01", furnished: true, petsAllowed: false, categoryIds: ["studios", "students"], featured: false,
    visitedOn: "2027-01-09", agentId: "rui", image: "/placeholder/apt-2.webp",
    imageAlt: { en: "Bright studio with plants", pt: "Estúdio luminoso com plantas", es: "Estudio luminoso con plantas" } }),
  a({ id: "21", slug: "t1-cedofeita-bookshop", cityId: "porto", neighborhoodId: "cedofeita", location: [-8.6231, 41.1562],
    title: { en: "1-bedroom above a bookshop", pt: "T1 por cima de uma livraria", es: "Piso de 1 hab. sobre una librería" },
    bedrooms: 1, areaM2: 48, price: { rent: 790, bills: 75, internet: 40 }, depositMonths: 2, minMonths: 6, maxMonths: 18,
    availableFrom: "2027-04-01", furnished: true, petsAllowed: true, categoryIds: ["remote", "pets"], featured: false,
    visitedOn: "2027-01-23", agentId: "rui", image: "/placeholder/apt-8.webp",
    imageAlt: { en: "Room with large windows and wooden floor", pt: "Divisão com janelas grandes e soalho", es: "Habitación con ventanales y suelo de madera" } }),
];

export const getFeatured = () =>
  apartments
    .filter((x) => x.featured)
    .sort((x, y) => (x.featuredOrder ?? 99) - (y.featuredOrder ?? 99));

export const neighborhoodById = (id: string) => neighborhoods.find((n) => n.id === id);
export const agentById = (id: string) => agents.find((g) => g.id === id);
export const cityById = (id: string) => cities.find((c) => c.id === id);

// ---------- Detail page helpers (mock until the data comes from Supabase) ----------
export const apartmentBySlug = (slug: string) => apartments.find((x) => x.slug === slug);

export type AmenityKey = "wifi" | "desk" | "washer" | "dishwasher" | "heating" | "ac" | "linens" | "kitchen" | "balcony" | "elevator";

export function amenitiesFor(apt: Apartment): AmenityKey[] {
  const base: AmenityKey[] = ["wifi", "kitchen", "washer", "heating", "linens"];
  if (apt.categoryIds.includes("remote")) base.push("desk");
  if (apt.bedrooms >= 2) base.push("dishwasher");
  if (apt.areaM2 >= 60) base.push("ac");
  if (/balcon|varanda|terra/i.test(apt.title.en + apt.title.pt)) base.push("balcony");
  if (apt.slug.length % 2 === 0) base.push("elevator");
  return base;
}

const ALL_PHOTOS = ["/placeholder/apt-1.webp", "/placeholder/apt-2.webp", "/placeholder/apt-3.webp", "/placeholder/apt-4.webp", "/placeholder/apt-5.webp", "/placeholder/apt-6.webp", "/placeholder/apt-8.webp"];
/** Main photo first, then the others (placeholder set). */
export const galleryFor = (apt: Apartment) => [apt.image, ...ALL_PHOTOS.filter((p) => p !== apt.image)].slice(0, 5);

/** Mirrors cities.required_documents in supabase/seed.sql. */
export const requiredDocuments: Record<"employed" | "freelance" | "student", string[]> = {
  employed: ["passport", "contract", "payslips_3"],
  freelance: ["passport", "tax_return", "bank_statements_3"],
  student: ["passport", "enrolment", "guarantor"],
};
