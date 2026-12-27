import { routerLinkName as baroRs } from "../baro-rs/info";
import { routerLinkName as basta } from "../basta/info";
import { routerLinkName as chai } from "../chai/info";
import { routerLinkName as studyHub } from "../cnt/info";
import { routerLinkName as docuflow } from "../docuflow/info";
import { routerLinkName as fury } from "../fury/info";
import { routerLinkName as kew } from "../kew/info";
import { routerLinkName as picklePockets } from "../pickle-pockets/info";
import { routerLinkName as regViz } from "../regviz/info";
import { routerLinkName as rootline } from "../rootline/info";
import { routerLinkName as sliceGuard } from "../slice-guard/info";

export const projects = [
    { name: "Baro", to: baroRs, blurb: "A small round companion that feels the room around it" },
    { name: "Basta", to: basta, blurb: "An iPhone app that saves the recipe and skips the life story" },
    { name: "Pickle Pockets", to: picklePockets, blurb: "A 3D-printed holder that clips pickleballs to your bag" },
    { name: "Rootline", to: rootline, blurb: "A family tree you build together" },
    { name: "Slice Guard", to: sliceGuard, blurb: "Runs a 3D-printing lab’s requests" },
    { name: "Kew", to: kew, blurb: "Local AI agents in one Rust binary" },
    { name: "RegViz", to: regViz, blurb: "Shows what a regex really does" },
    { name: "Study Hub", to: studyHub, blurb: "Ask your notes questions, all in the browser" },
    { name: "Docuflow", to: docuflow, blurb: "Docs in Markdown with live React components" },
];

export const bots = [
    { name: "Chai", to: chai, blurb: "A Discord bot that draws your Fortnite locker" },
    { name: "Fury", to: fury, blurb: "Moderation and teams for a school’s gaming club" },
];
