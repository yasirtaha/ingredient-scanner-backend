// ============================================================================
// INGREDIENT SCANNER BACKEND API
// Node.js + Express server with Claude AI integration
// ============================================================================

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const axios = require('axios');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const CLAUDE_API_KEY = process.env.CLAUDE_API_KEY;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ============================================================================
// INGREDIENT DATABASE - Pre-analyzed common ingredients
// ============================================================================

const ingredientDatabase = {
  // Good ingredients
  'almonds': {
    category: 'good',
    healthScore: 90,
    shortTerm: 'Protein and healthy fats provide sustained energy without blood sugar spikes.',
    longTerm: 'Contains vitamin E and polyphenols that support heart health and cognitive function.',
    warnings: []
  },
  'oats': {
    category: 'good',
    healthScore: 85,
    shortTerm: 'High in beta-glucan fiber, promotes steady energy and satiety.',
    longTerm: 'Supports cholesterol levels and cardiovascular health.',
    warnings: []
  },
  'olive oil': {
    category: 'good',
    healthScore: 88,
    shortTerm: 'Rich in polyphenols with anti-inflammatory properties.',
    longTerm: 'Reduces risk of cardiovascular disease and supports brain health.',
    warnings: []
  },
  'blueberries': {
    category: 'good',
    healthScore: 92,
    shortTerm: 'High in antioxidants, supports mental clarity.',
    longTerm: 'May improve memory and reduce cognitive decline risk.',
    warnings: []
  },
  
  // Caution ingredients
  'sugar': {
    category: 'caution',
    healthScore: 35,
    shortTerm: 'Rapid blood sugar spike followed by energy crash.',
    longTerm: 'Regular consumption linked to type 2 diabetes and obesity.',
    warnings: ['High added sugar content']
  },
  'high fructose corn syrup': {
    category: 'caution',
    healthScore: 25,
    shortTerm: 'May cause blood sugar spikes and energy crashes.',
    longTerm: 'Associated with metabolic syndrome and fatty liver disease.',
    warnings: ['Processed sweetener', 'High in fructose']
  },
  'sodium nitrite': {
    category: 'concern',
    healthScore: 30,
    shortTerm: 'May cause headaches in sensitive individuals.',
    longTerm: 'Potential carcinogen; may increase heart disease risk.',
    warnings: ['Potential carcinogen', 'Artificial preservative']
  },
  'artificial colors': {
    category: 'concern',
    healthScore: 20,
    shortTerm: 'May cause hyperactivity in children.',
    longTerm: 'Some linked to cancer in animal studies.',
    warnings: ['Artificial additive', 'No nutritional value']
  },
  'trans fat': {
    category: 'concern',
    healthScore: 10,
    shortTerm: 'Increases bad cholesterol quickly.',
    longTerm: 'Strongly linked to heart disease and inflammation.',
    warnings: ['Highly processed', 'Avoid entirely']
  },
  'palm oil': {
    category: 'caution',
    healthScore: 40,
    shortTerm: 'High in saturated fat; may raise cholesterol.',
    longTerm: 'Environmental concerns and potential cardiovascular impact.',
    warnings: ['High saturated fat', 'Environmental impact']
  }
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

// Determine if a product is ultraprocessed
function isUltraprocessed(ingredients) {
  const concerningKeywords = [
    'artificial', 'synthetic', 'emulsifier', 'guar gum', 'xanthan gum',
    'sodium benzoate', 'potassium sorbate', 'BHA', 'BHT', 'TBHQ',
    'high fructose corn syrup', 'trans fat', 'modified starch'
  ];

  const concernCount = ingredients.filter(ing =>
    concerningKeywords.some(keyword => ing.toLowerCase().includes(keyword))
  ).length;

  if (concernCount >= 5) return 'ultraprocessed';
  if (concernCount >= 3) return 'heavily_processed';
  if (concernCount >= 1) return 'processed';
  return 'lightly_processed';
}

// Calculate health score based on ingredients
function calculateHealthScore(ingredients) {
  if (ingredients.length === 0) return 50;

  let totalScore = 0;
  let scoredCount = 0;

  ingredients.forEach(ingredient => {
    const normalized = ingredient.toLowerCase().trim();
    if (ingredientDatabase[normalized]) {
      totalScore += ingredientDatabase[normalized].healthScore;
      scoredCount++;
    } else {
      // Unknown ingredients default to neutral
      totalScore += 50;
      scoredCount++;
    }
  });

  const averageScore = Math.round(totalScore / scoredCount);
  return Math.min(100, Math.max(0, averageScore));
}

// Analyze individual ingredients
function analyzeIngredients(ingredients) {
  return ingredients.map(ingredient => {
    const normalized = ingredient.toLowerCase().trim();
    const data = ingredientDatabase[normalized];

    if (data) {
      return {
        name: ingredient,
        category: data.category,
        healthScore: data.healthScore,
        warnings: data.warnings
      };
    }

    return {
      name: ingredient,
      category: 'unknown',
      healthScore: 50,
      warnings: []
    };
  });
}

// Generate alternative products
function getAlternatives(productName, ingredients) {
  const alternatives = [
    {
      name: 'Organic ' + productName,
      score: Math.min(95, calculateHealthScore(ingredients) + 8),
      reason: 'No synthetic pesticides or additives'
    },
    {
      name: 'Raw, Unprocessed ' + productName,
      score: Math.min(98, calculateHealthScore(ingredients) + 15),
      reason: 'Minimal processing, whole food source'
    },
    {
      name: 'Bulk ' + productName + ' (No Packaging)',
      score: calculateHealthScore(ingredients) + 5,
      reason: 'Fewer additives needed for shelf stability'
    }
  ];

  return alternatives;
}

// ============================================================================
// API ENDPOINTS
// ============================================================================

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'Backend is running ✅', timestamp: new Date() });
});

// Main endpoint: Analyze ingredients
app.post('/api/analyze-ingredients', async (req, res) => {
  try {
    const { ingredients, productName } = req.body;

    if (!ingredients || !Array.isArray(ingredients) || ingredients.length === 0) {
      return res.status(400).json({ error: 'Please provide at least one ingredient' });
    }

    // Calculate scores
    const healthScore = calculateHealthScore(ingredients);
    const processingLevel = isUltraprocessed(ingredients);
    const analyzedIngredients = analyzeIngredients(ingredients);
    const alternatives = getAlternatives(productName || 'Product', ingredients);

    // Find short-term and long-term impacts
    let shortTermImpact = 'Mixed nutritional profile.';
    let longTermImpact = 'Depends on consumption frequency.';

    analyzedIngredients.forEach(ing => {
      if (ing.category === 'good' && healthScore > 70) {
        shortTermImpact = 'Provides sustained energy without crashes.';
        longTermImpact = 'Supports overall health with regular consumption.';
      } else if (ing.category === 'concern' && healthScore < 40) {
        shortTermImpact = 'May cause energy crashes and inflammation.';
        longTermImpact = 'Regular consumption may increase disease risk.';
      }
    });

    // Return analysis
    res.json({
      success: true,
      productName: productName || 'Analyzed Product',
      healthScore,
      processingLevel,
      ingredientCount: ingredients.length,
      ingredients: analyzedIngredients,
      impacts: {
        shortTerm: shortTermImpact,
        longTerm: longTermImpact
      },
      alternatives,
      analyzedAt: new Date()
    });

  } catch (error) {
    console.error('Error analyzing ingredients:', error);
    res.status(500).json({ error: 'Failed to analyze ingredients', details: error.message });
  }
});

// OCR Endpoint: Process image and extract text (placeholder)
app.post('/api/extract-text-from-image', async (req, res) => {
  try {
    const { imageBase64 } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ error: 'Please provide an image in base64 format' });
    }

    // In production, you'd use Google Vision API or Azure Computer Vision
    // For now, return mock data
    const mockIngredients = [
      'Almonds',
      'Sea salt',
      'Honey',
      'Gum arabic'
    ];

    res.json({
      success: true,
      ingredients: mockIngredients,
      confidence: 0.85,
      message: 'Image processed. In production, integrate with Google Vision API or similar.'
    });

  } catch (error) {
    console.error('Error processing image:', error);
    res.status(500).json({ error: 'Failed to process image', details: error.message });
  }
});

// Search products
app.get('/api/products/search', (req, res) => {
  const { query } = req.query;

  if (!query || query.length < 2) {
    return res.status(400).json({ error: 'Search query must be at least 2 characters' });
  }

  // Mock product database
  const mockProducts = [
    { id: 1, name: 'Organic Almonds', ingredients: ['Almonds'], score: 90 },
    { id: 2, name: 'Raw Almonds', ingredients: ['Almonds', 'Sea salt'], score: 92 },
    { id: 3, name: 'Almond Butter', ingredients: ['Almonds', 'Sea salt', 'Sugar'], score: 75 }
  ];

  const results = mockProducts.filter(p =>
    p.name.toLowerCase().includes(query.toLowerCase())
  );

  res.json({ success: true, results });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Server error', details: err.message });
});

// Start server
app.listen(PORT, () => {
  console.log(`✅ Ingredient Scanner Backend running on http://localhost:${PORT}`);
  console.log(`📊 API Documentation:`);
  console.log(`   POST /api/analyze-ingredients`);
  console.log(`   POST /api/extract-text-from-image`);
  console.log(`   GET  /api/products/search`);
  console.log(`   GET  /health`);
});

module.exports = app;
