// Every claim here comes from the baro-rs README and STORAGE.md. Check those
// before changing it: the face is planned, the instrument screens are real.

export type Mood = 'calm' | 'cold' | 'hot' | 'stuffy' | 'dark';

export const moods: { id: Mood; label: string; reaction: string }[] = [
    { id: 'calm', label: 'Comfortable', reaction: 'Nothing to report, so it just looks around.' },
    { id: 'cold', label: 'Freezing', reaction: 'It shivers and its eyes turn blue.' },
    { id: 'hot', label: 'Too hot', reaction: 'It goes droopy, flushed and sweaty.' },
    { id: 'stuffy', label: 'Stuffy', reaction: 'CO₂ is climbing, so its eyelids get heavy. Open a window and it perks up.' },
    { id: 'dark', label: 'Lights out', reaction: 'It dims and falls asleep. Touch it to wake it.' },
];

export const shakeReaction = 'You made it dizzy. Give it a second.';
export const wakeReaction = 'You woke it. It will drift off again.';

const base = `${import.meta.env.BASE_URL}baro-rs/ui/`;

export const screens = [
    { id: 'readings', label: 'Every reading', src: `${base}readings.webp`, note: 'Five sensors around the edge, with an overall verdict in the middle.' },
    { id: 'temperature', label: 'One dial', src: `${base}temperature.webp`, note: 'Tap a sensor to fill the screen with it.' },
    { id: 'pressure', label: 'A trend', src: `${base}pressure.webp`, note: 'Seven time windows. This one is the last hour of pressure.' },
    { id: 'sensors', label: 'Sensor check', src: `${base}sensors.webp`, note: 'What each sensor last said, and when.' },
] as const;

export type ScreenId = (typeof screens)[number]['id'];

export const parts = [
    { id: 'display', name: 'Screen', detail: 'A 1.43-inch round AMOLED, 466 pixels across. A mostly black face uses very little power.' },
    { id: 'brain', name: 'Processor', detail: 'An ESP32-S3 with Wi-Fi and Bluetooth, so it can update itself and find other Baros.' },
    { id: 'sensors', name: 'Air sensors', detail: 'Temperature, humidity, CO₂, pressure and light. Pressure also gives altitude and incoming weather.' },
    { id: 'gps', name: 'Position', detail: 'A satellite receiver for tracks and distance. The barometer fills in the climbs.' },
    { id: 'battery', name: 'Battery', detail: 'The goal is days to weeks on a charge, so it sleeps whenever nothing needs it.' },
    { id: 'case', name: 'Case', detail: '3D printed, water resistant, and made to hang off a backpack.' },
] as const;

export type PartId = (typeof parts)[number]['id'];

export const storageTiers = [
    { name: 'Every 5 minutes', mbPerYear: 27, label: '27 MB' },
    { name: 'Every hour', mbPerYear: 2.2, label: '2.2 MB' },
    { name: 'Every day', mbPerYear: 0.09, label: '0.09 MB' },
];

export const working = [
    'Temperature, humidity, CO₂, light and pressure, read every 10 seconds',
    'History saved to a microSD card',
    'The touch screens shown above, running on a round AMOLED test board',
    'Wi-Fi setup on the device, with a backup clock for when it is offline',
    'A desktop simulator that draws the real interface',
];

export const planned = [
    'The animated face and its moods',
    'One finished circuit board, and a case to put it in',
    'Alarms, vibration and motion sensing',
    'Hike tracking and SOS',
    'Two Baros noticing each other and visiting',
];
