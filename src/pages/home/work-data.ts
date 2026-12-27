export interface Job {
    company: string;
    url?: string;
    role: string;
    period: string;
    /** When it began, for the list of dates. */
    since: string;
    summary: string;
    /** The one number, or word, worth remembering. */
    figure: string;
    caption: string;
}

/** Newest first, which is also front to back. */
export const jobs: Job[] = [
    {
        company: "Chargebacks911",
        url: "https://chargebacks911.com",
        role: "Software Engineer",
        period: "May 2026 to now",
        since: "May 2026",
        summary: "Full-stack work on the systems behind the dispute and payments platforms. I started as an intern on the AI and automation team, building browser automation and data ingestion from the ground up.",
        figure: "7 months",
        caption: "from intern to engineer",
    },
    {
        company: "Pickle Pockets",
        url: "https://picklepockets.shop",
        role: "Founder and product designer",
        period: "August 2025 to now",
        since: "Aug 2025",
        summary: "I designed the Tri Pickle Pocket and took it from first prototype to retail. Then I built the shop, ran the ads and signed up local clubs.",
        figure: "3 balls",
        caption: "on one clip, my own design",
    },
    {
        company: "University of South Florida",
        url: "https://www.usf.edu",
        role: "Lead teaching assistant, 3D printing lab",
        period: "January 2025 to May 2026",
        since: "Jan 2025",
        summary: "I led a team of 6 that kept 12 printers running, taught weekly labs for a 200-student engineering course, and built Slice Guard to replace the email pile.",
        figure: "500+",
        caption: "prints handed out at school events",
    },
    {
        company: "Chai Designs",
        role: "Full stack developer",
        period: "August 2024 to December 2025",
        since: "Aug 2024",
        summary: "I designed and built production websites and apps in Vue and React, with live data and secure sign-in, and wrote internal tools in Rust where speed mattered.",
        figure: "17 months",
        caption: "of sites designed and shipped",
    },
    {
        company: "Self-employed",
        role: "Crypto and blockchain developer",
        period: "February 2020 to June 2024",
        since: "Feb 2020",
        summary: "I built the panels where people bought and managed NFTs, and Solana contracts in Rust that unlocked perks on Discord, for 223 clients.",
        figure: "5M+",
        caption: "users reached across every system",
    },
    {
        company: "Florida Virtual School",
        url: "https://www.flvs.net",
        role: "Software engineering tutor",
        period: "June 2020 to June 2023",
        since: "Jun 2020",
        summary: "I taught high school students to design, build, test and debug Python programs, and to think in objects.",
        figure: "3 years",
        caption: "of teaching Python",
    },
];
