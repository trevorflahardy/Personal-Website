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

export interface Project {
    name: string;
    /** Route name of its page. */
    to: string;
    /** Its pictures in public/windows, taken by tools/project-windows/capture.mjs. */
    slug: string;
    blurb: string;
}

/**
 * In the order they hang around the visitor, clockwise from the front. The
 * intro film has Baro on the left and Rootline on the right, so they stay there.
 */
export const projects: Project[] = [
    { name: "Pickle Pockets", to: picklePockets, slug: "pickle-pockets", blurb: "A 3D-printed holder that clips pickleballs to your bag" },
    { name: "Rootline", to: rootline, slug: "rootline", blurb: "A family tree you build together" },
    { name: "Basta", to: basta, slug: "basta", blurb: "An iPhone app that saves the recipe and skips the life story" },
    { name: "Slice Guard", to: sliceGuard, slug: "slice-guard", blurb: "Runs a 3D-printing lab’s requests" },
    { name: "Kew", to: kew, slug: "kew", blurb: "Local AI agents in one Rust binary" },
    { name: "RegViz", to: regViz, slug: "regviz", blurb: "Shows how a form knows that’s not an email" },
    { name: "Study Hub", to: studyHub, slug: "cnt-study-hub", blurb: "Ask your notes questions, all in the browser" },
    { name: "Docuflow", to: docuflow, slug: "docuflow", blurb: "Docs in Markdown with live React components" },
    { name: "Chai", to: chai, slug: "chai", blurb: "A Discord bot that draws your Fortnite locker" },
    { name: "Fury", to: fury, slug: "fury", blurb: "A Discord bot for a school’s gaming club" },
    { name: "Baro", to: baroRs, slug: "baro-rs", blurb: "A small round companion that feels the room around it" },
];
