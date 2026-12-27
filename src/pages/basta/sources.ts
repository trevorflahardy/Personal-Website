/** Three made-up places a recipe can come from, cut into what Basta keeps and what it leaves. */

export interface Piece {
    text: string;
    /** What it turns into in the recipe. Nothing for the rest. */
    keep?: { kind: "title" | "ingredient" | "step"; text: string; amount?: string };
}

export interface Source {
    id: "post" | "page" | "book";
    tab: string;
    heading: string;
    pieces: Piece[];
    how: string;
}

const ingredient = (text: string, name: string, amount: string): Piece => ({ text, keep: { kind: "ingredient", text: name, amount } });
const step = (text: string, kept: string): Piece => ({ text, keep: { kind: "step", text: kept } });
const title = (text: string, kept = text): Piece => ({ text, keep: { kind: "title", text: kept } });

export const sources: Source[] = [
    {
        id: "post",
        tab: "A post",
        heading: "A cooking post",
        pieces: [
            { text: "ok I have made these FOUR times since sunday and I’m not sorry." },
            title("LEMON PANCAKES", "Lemon pancakes"),
            { text: "you guys. so you need" },
            ingredient("200 g flour,", "Flour", "200 g"),
            ingredient("2 eggs,", "Eggs", "2"),
            ingredient("300 ml milk,", "Milk", "300 ml"),
            ingredient("the zest of 1 lemon", "Lemon", "1"),
            { text: "(my sister said lime?? we’re not speaking)" },
            ingredient("and 40 g butter.", "Butter", "40 g"),
            step("whisk it all until smooth,", "Whisk it all until smooth."),
            { text: "have a little dance," },
            step("then fry in the butter until golden on both sides.", "Fry in the butter until golden on both sides."),
            { text: "that’s it!! link in bio for my pan. comment PANCAKE and I’ll send you my ebook #sunday #blessed #pancaketok" },
        ],
        how: "Two readers go over a post: Apple’s AI model, which runs on the iPhone itself, and a set of rules I wrote. The rules copy amounts word for word, so when they find everything the AI did, Basta goes with the rules.",
    },
    {
        id: "page",
        tab: "A web page",
        heading: "Ladle & Longing",
        pieces: [
            { text: "I’ll never forget the first tomato I ever loved. It was 1998. My aunt had just sold the boat." },
            title("Roast tomato soup"),
            { text: "Before we get to it, a word about bowls. Subscribe to keep reading about bowls. Jump to recipe? You could, but then you’d miss the boat." },
            ingredient("1.2 kg tomatoes, halved", "Tomatoes", "1.2 kg"),
            ingredient("4 cloves garlic", "Garlic", "4 cloves"),
            ingredient("2 onions, in wedges", "Onions", "2"),
            ingredient("3 tbsp olive oil", "Olive oil", "3 tbsp"),
            { text: "You might also like: 41 ways with toast." },
            step("Roast everything at 200°C for 40 minutes.", "Roast everything at 200°C for 40 minutes."),
            { text: "This is when I usually call my aunt." },
            step("Blend until smooth and season.", "Blend until smooth and season."),
            { text: "Rate this recipe! Sign up for the soup newsletter. 212 comments." },
        ],
        how: "Most recipe websites hide a tidy copy of the recipe in the page for search engines. Basta looks for that first, so there’s usually no AI involved, and no aunt.",
    },
    {
        id: "book",
        tab: "A cookbook page",
        heading: "Page 112",
        pieces: [
            { text: "112 · CAKES & LOAVES" },
            title("Banana bread"),
            { text: "A loaf for bananas that nobody wanted on Thursday. It keeps for four days in a tin, though it has never had the chance." },
            ingredient("3 ripe bananas", "Bananas", "3"),
            ingredient("180 g brown sugar", "Brown sugar", "180 g"),
            ingredient("2 eggs", "Eggs", "2"),
            ingredient("120 g butter, melted", "Butter", "120 g"),
            ingredient("250 g self-raising flour", "Self-raising flour", "250 g"),
            step("Mash the bananas and beat in everything but the flour.", "Mash the bananas and beat in everything but the flour."),
            step("Fold in the flour and bake at 170°C for an hour.", "Fold in the flour and bake at 170°C for an hour."),
            { text: "See also: Banana pudding, page 140." },
        ],
        how: "Take a photo of the page and the iPhone reads the words in the picture. Then they go the same way as a post. It can also take in a whole cookbook from a PDF or an ebook.",
    },
];
