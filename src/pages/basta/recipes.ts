/** Made-up recipes in the shape Basta keeps them. The pasta is the sample that comes with the app. */

/** The app's aisles, in the order most shops are walked. */
export const AISLES = [
    "Produce", "Bakery", "Dairy & eggs", "Pasta, rice & grains", "Cans & jars", "Oils & sauces", "Baking", "Herbs & spices",
] as const;
export type Aisle = (typeof AISLES)[number];

export interface Ingredient {
    name: string;
    amount?: number;
    /** "g", "tsp" or a counting word such as "cloves". */
    unit?: string;
    note?: string;
    aisle: Aisle;
}

export type Picture = "shakshuka" | "lasagne" | "pasta" | "pan" | "soup" | "salad" | "pancakes" | "bread";

export interface Recipe {
    id: string;
    title: string;
    /** Name of its picture in public/basta-app. */
    picture: Picture;
    minutes: number;
    serves: number;
    ingredients: Ingredient[];
}

export const pasta: Recipe = {
    id: "pasta",
    title: "Garlic butter pasta",
    picture: "pasta",
    minutes: 25,
    serves: 4,
    ingredients: [
        { name: "Spaghetti", amount: 400, unit: "g", aisle: "Pasta, rice & grains" },
        { name: "Butter", amount: 80, unit: "g", aisle: "Dairy & eggs" },
        { name: "Garlic", amount: 6, unit: "cloves", note: "thinly sliced", aisle: "Produce" },
        { name: "Chilli flakes", amount: 0.25, unit: "tsp", aisle: "Herbs & spices" },
        { name: "Lemon", amount: 1, note: "zested and halved", aisle: "Produce" },
        { name: "Parmesan", amount: 60, unit: "g", note: "finely grated", aisle: "Dairy & eggs" },
        { name: "Parsley", amount: 1, unit: "handful", note: "chopped", aisle: "Produce" },
    ],
};

export const week: Recipe[] = [
    pasta,
    {
        id: "pancakes",
        title: "Lemon pancakes",
        picture: "pancakes",
        minutes: 20,
        serves: 4,
        ingredients: [
            { name: "Flour", amount: 200, unit: "g", aisle: "Baking" },
            { name: "Eggs", amount: 2, aisle: "Dairy & eggs" },
            { name: "Milk", amount: 300, unit: "ml", aisle: "Dairy & eggs" },
            { name: "Lemon", amount: 1, aisle: "Produce" },
            { name: "Butter", amount: 40, unit: "g", aisle: "Dairy & eggs" },
        ],
    },
    {
        id: "soup",
        title: "Roast tomato soup",
        picture: "soup",
        minutes: 50,
        serves: 4,
        ingredients: [
            { name: "Tomatoes", amount: 1200, unit: "g", aisle: "Produce" },
            { name: "Garlic", amount: 4, unit: "cloves", aisle: "Produce" },
            { name: "Onions", amount: 2, aisle: "Produce" },
            { name: "Olive oil", amount: 3, unit: "tbsp", aisle: "Oils & sauces" },
            { name: "Sourdough", amount: 1, unit: "loaf", aisle: "Bakery" },
        ],
    },
    {
        id: "traybake",
        title: "Squash traybake",
        picture: "pan",
        minutes: 45,
        serves: 4,
        ingredients: [
            { name: "Butternut squash", amount: 1, aisle: "Produce" },
            { name: "Onions", amount: 1, aisle: "Produce" },
            { name: "Chickpeas", amount: 1, unit: "can", aisle: "Cans & jars" },
            { name: "Olive oil", amount: 2, unit: "tbsp", aisle: "Oils & sauces" },
            { name: "Smoked paprika", amount: 2, unit: "tsp", aisle: "Herbs & spices" },
        ],
    },
];

const FRACTIONS: Record<number, string> = { 1: "⅛", 2: "¼", 3: "⅜", 4: "½", 5: "⅝", 6: "¾", 7: "⅞" };
const PLURALS: Record<string, string> = { cloves: "clove", handful: "handfuls", loaf: "loaves", can: "cans" };

/** "1½ cloves", "1.2 kg", "¼ tsp". */
export function amountText({ amount, unit }: Pick<Ingredient, "amount" | "unit">): string {
    if (amount === undefined) return "";
    if (unit === "g" && amount >= 1000) return `${Number((amount / 1000).toFixed(2))} kg`;
    if (unit === "g" || unit === "ml") return `${Math.round(amount)} ${unit}`;
    const eighths = Math.round(amount * 8);
    const whole = Math.floor(eighths / 8);
    const text = `${whole || ""}${FRACTIONS[eighths % 8] ?? ""}`;
    let word = unit;
    if (unit === "cloves" && amount <= 1) word = PLURALS.cloves;
    else if (unit && unit !== "cloves" && unit in PLURALS && amount > 1) word = PLURALS[unit];
    return word ? `${text} ${word}` : text;
}

export interface ShoppingItem extends Ingredient {
    /** The recipes that need it. */
    recipes: string[];
}

/** One list out of several recipes: the same thing in the same unit is added up. */
export function shoppingList(recipes: Recipe[]): { aisle: Aisle; items: ShoppingItem[] }[] {
    const items = new Map<string, ShoppingItem>();
    for (const recipe of recipes) {
        for (const { note: _note, ...ingredient } of recipe.ingredients) {
            const key = `${ingredient.name}/${ingredient.unit ?? ""}`;
            const known = items.get(key);
            if (known) {
                known.amount = (known.amount ?? 0) + (ingredient.amount ?? 0);
                known.recipes.push(recipe.title);
            } else {
                items.set(key, { ...ingredient, recipes: [recipe.title] });
            }
        }
    }
    return AISLES.map((aisle) => ({ aisle, items: [...items.values()].filter((item) => item.aisle === aisle) }))
        .filter((section) => section.items.length > 0);
}
