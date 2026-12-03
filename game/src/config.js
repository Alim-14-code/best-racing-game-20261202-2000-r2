// Velocity Grand Prix — central tuning: cars, tracks, race rules and HUD constants.
// Every number here is original tuning for this game; change one and the whole field feels it.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const TOTAL_LAPS = 3;
export const RIVAL_COUNT = 5;
export const TRACK_HALF_WIDTH = 52;
export const STEP = 1 / 60;

// Three cars that genuinely play differently: top speed vs grip vs acceleration.
export const CARS = [
  {
    id: 'falcon', name: 'FALCON GT', tag: 'TOP SPEED', color: '#ff3b30', dark: '#8f130d',
    accent: '#ffd60a', topSpeed: 640, accel: 300, grip: 0.86, turn: 2.55, boost: 1.0,
    blurb: 'Fastest on the straights, lazy in the hairpins.',
  },
  {
    id: 'rhino', name: 'RHINO X', tag: 'GRIP KING', color: '#0a84ff', dark: '#073a75',
    accent: '#64d2ff', topSpeed: 575, accel: 330, grip: 1.18, turn: 3.15, boost: 0.9,
    blurb: 'Sticks to the asphalt. Brake late, turn in, go.',
  },
  {
    id: 'comet', name: 'COMET S', tag: 'LAUNCH', color: '#ffd60a', dark: '#8a6d00',
    accent: '#ff375f', topSpeed: 600, accel: 430, grip: 0.98, turn: 2.85, boost: 1.15,
    blurb: 'Rocket off the line and out of every corner.',
  },
];

// Three circuits with different character. Control points are world coordinates;
// the track is a closed Catmull-Rom loop through them, start/finish at point 0.
export const TRACKS = [
  {
    id: 'ember', name: 'EMBER LOOP', tag: 'TECHNICAL', laps: 3,
    blurb: 'Tight S-bends and a hairpin. Braking wins here.',
    sky: '#1a0b2e', grassA: '#12351f', grassB: '#0e2c19',
    points: [
      [0, 0], [520, -60], [980, 60], [1180, 420], [1020, 780], [1080, 1120],
      [760, 1330], [360, 1180], [120, 1420], [-260, 1280], [-420, 900],
      [-180, 640], [-460, 330], [-320, 40],
    ],
  },
  {
    id: 'solar', name: 'SOLAR SPEEDWAY', tag: 'HIGH SPEED', laps: 3,
    blurb: 'Long sweepers and a flat-out back straight. Hold it wide open.',
    sky: '#0b1e33', grassA: '#14301c', grassB: '#102a18',
    points: [
      [0, 0], [700, -140], [1400, -80], [1780, 320], [1700, 820], [1180, 1080],
      [520, 1000], [80, 1150], [-420, 900], [-520, 420], [-260, 60],
    ],
  },
  {
    id: 'harbor', name: 'HARBOR HAIRPINS', tag: 'MIXED', laps: 3,
    blurb: 'Hairpins, a chicane and a harbour straight. Everything, all at once.',
    sky: '#101c2e', grassA: '#16301f', grassB: '#122a1b',
    points: [
      [0, 0], [420, -180], [900, -120], [1150, 180], [900, 480], [1150, 760],
      [900, 1080], [420, 980], [520, 1380], [40, 1520], [-420, 1300],
      [-560, 860], [-300, 560], [-620, 220], [-360, -40],
    ],
  },
];

export const BOOST_PAD_COUNT = 4;
export const PICKUP_COUNT = 5;
export const SECTORS = 3;
export const PLAYER_COLORS = ['#ff3b30', '#0a84ff', '#ffd60a', '#30d158', '#bf5af2', '#ff9f0a'];
export const RIVAL_NAMES = ['VEX', 'NOVA', 'JOLT', 'ORBIT', 'PIXL'];
