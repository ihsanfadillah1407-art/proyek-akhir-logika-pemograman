class BaseScorer {
  // min-max normalization ke range 0..1
  normalize(values) {
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (max === min) return values.map(() => 1); // kalau semua sama
    return values.map(v => (v - min) / (max - min));
  }
}
     
class WeightedScorer extends BaseScorer {
  constructor(weights) {
    super();
    this.weights = weights; // { price: 0.3, rating: 0.4, stock: 0.3 }
  }

  score(products) {
    // Untuk rekomendasi: rating & stock makin besar makin bagus,
    // price makin kecil makin bagus -> price dibalik (1 - normalizedPrice)
    const prices = products.map(p => p.price);
    const ratings = products.map(p => p.rating);
    const stocks = products.map(p => p.stock);

    const nPrice = this.normalize(prices).map(x => 1 - x);
    const nRating = this.normalize(ratings);
    const nStock = this.normalize(stocks);

    return products.map((p, i) => {
      const total =
        (nPrice[i] * this.weights.price) +
        (nRating[i] * this.weights.rating) +
        (nStock[i] * this.weights.stock);

      return {
        id: p.id,
        name: p.name,
        category: p.Category?.name ?? "-",
        price: p.price,
        rating: p.rating,
        stock: p.stock,
        score: Number(total.toFixed(4))
      };
    }).sort((a, b) => b.score - a.score);
  }
}

module.exports = { BaseScorer, WeightedScorer };
`