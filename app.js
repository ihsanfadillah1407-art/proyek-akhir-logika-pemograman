const express = require("express");
const path = require("path");
const methodOverride = require("method-override");
const expressLayouts = require("express-ejs-layouts");
const fs = require("fs/promises");

const { sequelize } = require("./models");
const CategoryModel = require("./models/category");
const ProductModel = require("./models/product");
const { WeightedScorer } = require("./services/recommender");

const Category = CategoryModel(sequelize);
const Product = ProductModel(sequelize);

// Relasi 2 tabel: Category 1..* Product
Category.hasMany(Product, { foreignKey: { allowNull: false }, onDelete: "CASCADE" });
Product.belongsTo(Category);

const app = express();
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride("_method"));

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(expressLayouts);
app.set("layout", "layout");

// init DB + seed data
async function init() {
  await sequelize.authenticate();
  await sequelize.sync();

  const countCat = await Category.count();
  if (countCat === 0) {
    await Category.bulkCreate([
      { name: "Elektronik" },
      { name: "Makanan" },
      { name: "Kebutuhan Rumah" }
    ]);
  }

  const countProd = await Product.count();
  if (countProd === 0) {
    const cats = await Category.findAll();
    const byName = Object.fromEntries(cats.map(c => [c.name, c.id]));

    await Product.bulkCreate([
      { name: "Headphone", price: 350000, rating: 4.5, stock: 20, CategoryId: byName["Elektronik"] },
      { name: "Rice Cooker", price: 450000, rating: 4.2, stock: 10, CategoryId: byName["Kebutuhan Rumah"] },
      { name: "Cokelat", price: 25000, rating: 4.8, stock: 50, CategoryId: byName["Makanan"] }
    ]);
  }
}

// HOME
app.get("/", async (req, res) => {
  const totalProducts = await Product.count();
  const totalCategories = await Category.count();
  res.render("home", { totalProducts, totalCategories });
});

// LIST PRODUCTS (CRUD - READ)
app.get("/products", async (req, res) => {
  const products = await Product.findAll({ include: Category, order: [["id", "DESC"]] });
  res.render("products/list", { products });
});

// FORM ADD (CRUD - CREATE)
app.get("/products/new", async (req, res) => {
  const categories = await Category.findAll({ order: [["name", "ASC"]] });
  res.render("products/form", { mode: "create", product: null, categories });
});

app.post("/products", async (req, res) => {
  const { name, price, rating, stock, CategoryId } = req.body;
  await Product.create({
    name,
    price: Number(price),
    rating: Number(rating),
    stock: Number(stock),
    CategoryId: Number(CategoryId)
  });
  res.redirect("/products");
});

// FORM EDIT (CRUD - UPDATE)
app.get("/products/:id/edit", async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  const categories = await Category.findAll({ order: [["name", "ASC"]] });
  if (!product) return res.status(404).send("Product not found");
  res.render("products/form", { mode: "edit", product, categories });
});

app.put("/products/:id", async (req, res) => {
  const { name, price, rating, stock, CategoryId } = req.body;
  const product = await Product.findByPk(req.params.id);
  if (!product) return res.status(404).send("Product not found");

  await product.update({
    name,
    price: Number(price),
    rating: Number(rating),
    stock: Number(stock),
    CategoryId: Number(CategoryId)
  });

  res.redirect("/products");
});

// DELETE (CRUD - DELETE)
app.delete("/products/:id", async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return res.status(404).send("Product not found");
  await product.destroy();
  res.redirect("/products");
});

// RECOMMENDATION (algoritma + async file write)
app.get("/recommend", async (req, res) => {
  const products = await Product.findAll({ include: Category });

  const scorer = new WeightedScorer({ price: 0.3, rating: 0.4, stock: 0.3 });
  const ranked = scorer.score(products);

  // Async proses ke-2: write file log hasil rekomendasi
  await fs.mkdir(path.join(__dirname, "logs"), { recursive: true });
  await fs.writeFile(
    path.join(__dirname, "logs", "recommendation.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), ranked }, null, 2),
    "utf-8"
  );

  res.render("results", { ranked });
});

const PORT = 3000;

init()
  .then(() => {
    app.listen(PORT, () => console.log(`Running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error("Failed to init app:", err);
    process.exit(1);
  });
