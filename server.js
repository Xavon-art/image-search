const express = require('express');
const axios = require('axios');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// In-memory storage for recent searches (use database in production)
let recentSearches = [];

// Bing Image Search API configuration
const BING_SEARCH_KEY = process.env.BING_SEARCH_KEY || 'YOUR_BING_API_KEY';
const BING_SEARCH_ENDPOINT = 'https://api.bing.microsoft.com/v7.0/images/search';

/**
 * GET /query/:searchQuery
 * Search for images
 * Query params: ?page=1
 */
app.get('/api/query/:searchQuery', async (req, res) => {
    try {
        const searchQuery = decodeURIComponent(req.params.searchQuery);
        const page = parseInt(req.query.page) || 1;
        const offset = (page - 1) * 10;

        // Add to recent searches
        addToRecentSearches(searchQuery);

        // Search using Bing Image Search API
        const response = await axios.get(BING_SEARCH_ENDPOINT, {
            headers: {
                'Ocp-Apim-Subscription-Key': BING_SEARCH_KEY
            },
            params: {
                q: searchQuery,
                count: 10,
                offset: offset,
                imageType: 'Photo'
            }
        });

        // Transform response
        const results = response.data.value.map(image => ({
            imageUrl: image.contentUrl,
            pageUrl: image.hostPageUrl,
            imageSource: image.imageId,
            description: image.name,
            thumbnail: image.thumbnail.contentUrl
        }));

        res.json({
            success: true,
            data: results,
            query: searchQuery,
            page: page,
            totalResults: response.data.totalEstimatedMatches
        });

    } catch (error) {
        console.error('Search error:', error.message);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch images',
            message: error.message
        });
    }
});

/**
 * GET /recent
 * Get recently submitted search queries
 */
app.get('/api/recent', (req, res) => {
    try {
        res.json({
            success: true,
            recent: recentSearches.slice(0, 20) // Return last 20 searches
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to fetch recent searches'
        });
    }
});

/**
 * Utility function to add searches to recent list
 */
function addToRecentSearches(query) {
    // Remove if already exists
    const index = recentSearches.indexOf(query);
    if (index > -1) {
        recentSearches.splice(index, 1);
    }

    // Add to beginning
    recentSearches.unshift({
        query: query,
        timestamp: new Date().toISOString()
    });

    // Keep only last 50
    if (recentSearches.length > 50) {
        recentSearches = recentSearches.slice(0, 50);
    }
}

/**
 * Root route
 */
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/**
 * 404 Handler
 */
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Route not found'
    });
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🖼️  Image Search API running on http://localhost:${PORT}`);
    console.log(`\nEndpoints:`);
    console.log(`  GET  /api/query/:searchQuery?page=1`);
    console.log(`  GET  /api/recent`);
});

module.exports = app;