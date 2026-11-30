/**
 * Modelos 3D oficiais do repositório NASA 3D Resources (github.com/nasa/NASA-3D-Resources),
 * copiados sem alterações para assets/models/. Os fatos listados são dados públicos das missões.
 */
export const NASA_3D_SOURCE = 'https://github.com/nasa/NASA-3D-Resources';

export const MODELS = [
  {
    id: 'jwst',
    name: 'Telescópio Espacial James Webb',
    category: 'Observatório espacial',
    file: 'assets/models/jwst.glb',
    sizeMb: 1.0,
    sourceName: 'James Webb Space Telescope (B)',
    summary: 'Observatório infravermelho desenvolvido pela NASA com a ESA e a CSA.',
    facts: [
      ['Lançamento', '25 de dezembro de 2021'],
      ['Órbita', 'Em torno do ponto L2 Sol–Terra, a cerca de 1,5 milhão de km da Terra'],
      ['Espelho primário', '6,5 m, formado por 18 segmentos hexagonais'],
    ],
  },
  {
    id: 'hubble',
    name: 'Telescópio Espacial Hubble',
    category: 'Observatório espacial',
    file: 'assets/models/hubble.glb',
    sizeMb: 1.6,
    sourceName: 'Hubble Space Telescope (A)',
    summary: 'Telescópio em órbita baixa da Terra, projeto conjunto da NASA e da ESA.',
    facts: [
      ['Lançamento', '24 de abril de 1990, no ônibus espacial Discovery (STS-31)'],
      ['Espelho primário', '2,4 m de diâmetro'],
      ['Observa', 'Ultravioleta, luz visível e infravermelho próximo'],
    ],
  },
  {
    id: 'cassini',
    name: 'Cassini-Huygens',
    category: 'Sonda planetária',
    file: 'assets/models/cassini.glb',
    sizeMb: 1.6,
    sourceName: 'Cassini-Huygens (A)',
    summary: 'Missão a Saturno da NASA, ESA e Agência Espacial Italiana.',
    facts: [
      ['Lançamento', '15 de outubro de 1997'],
      ['Chegada a Saturno', '2004'],
      ['Sonda Huygens', 'Pousou em Titã em 14 de janeiro de 2005'],
      ['Fim da missão', '15 de setembro de 2017, com mergulho na atmosfera de Saturno'],
    ],
  },
  {
    id: 'perseverance',
    name: 'Rover Perseverance',
    category: 'Explorador de superfície',
    file: 'assets/models/perseverance.glb',
    sizeMb: 5.0,
    sourceName: 'Mars 2020 Perseverance Rover',
    summary: 'Rover da missão Mars 2020, que estuda a habitabilidade passada de Marte e coleta amostras.',
    facts: [
      ['Lançamento', '30 de julho de 2020'],
      ['Pouso', '18 de fevereiro de 2021'],
      ['Local', 'Cratera Jezero, Marte'],
    ],
  },
  {
    id: 'ingenuity',
    name: 'Helicóptero Ingenuity',
    category: 'Demonstrador tecnológico',
    file: 'assets/models/ingenuity.glb',
    sizeMb: 2.0,
    sourceName: 'Ingenuity Mars Helicopter',
    summary: 'Chegou a Marte com o Perseverance e foi o primeiro voo motorizado e controlado em outro planeta.',
    facts: [
      ['Primeiro voo', '19 de abril de 2021'],
      ['Total de voos', '72'],
      ['Encerramento', 'Janeiro de 2024, após danos nas pás do rotor'],
    ],
  },
];
