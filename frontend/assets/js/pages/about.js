import { fetchProducts } from '../data/products.js?v=3';
import { fetchCategories } from '../data/categories.js?v=3';
import { fetchBrands } from '../data/brands.js?v=3';

function setMetric(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = Number(value).toLocaleString('fr-FR');
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const [products, categories, brands] = await Promise.all([
      fetchProducts({ taille: 1 }),
      fetchCategories(),
      fetchBrands(),
    ]);

    setMetric('aboutProductCount', products.total);
    setMetric('aboutCategoryCount', categories.length);
    setMetric('aboutBrandCount', brands.length);
  } catch {
    // The page remains complete if the API is temporarily unavailable.
  }
});
