import React, { useState, useEffect } from 'react';
import { Search, Heart, User, List, Plus, X, Star, Play, Calendar, Eye } from 'lucide-react';
import { Card } from './components/ui/card';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Badge } from './components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import './App.css';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';

function App() {
  const [activeTab, setActiveTab] = useState('search');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [watchlist, setWatchlist] = useState([]);
  const [customLists, setCustomLists] = useState([]);
  const [newListName, setNewListName] = useState('');
  const [selectedAnime, setSelectedAnime] = useState(null);
  const [showAnimeDetail, setShowAnimeDetail] = useState(false);

  // Load watchlist and custom lists on mount
  useEffect(() => {
    loadWatchlist();
    loadCustomLists();
  }, []);

  const loadWatchlist = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/watchlist`);
      const data = await response.json();
      setWatchlist(data.watchlist || []);
    } catch (error) {
      console.error('Failed to load watchlist:', error);
    }
  };

  const loadCustomLists = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/lists`);
      const data = await response.json();
      setCustomLists(data.lists || []);
    } catch (error) {
      console.error('Failed to load custom lists:', error);
    }
  };

  const searchAnime = async (query, page = 1) => {
    if (!query.trim()) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/anime/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: query.trim(),
          page,
          per_page: 20
        }),
      });
      
      const data = await response.json();
      setSearchResults(data.results || []);
    } catch (error) {
      console.error('Search failed:', error);
      setSearchResults([]);
    } finally {
      setLoading(false);
    }
  };

  const addToWatchlist = async (anime) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/watchlist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(anime),
      });
      
      if (response.ok) {
        loadWatchlist();
      }
    } catch (error) {
      console.error('Failed to add to watchlist:', error);
    }
  };

  const removeFromWatchlist = async (animeId) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/watchlist/${animeId}`, {
        method: 'DELETE',
      });
      
      if (response.ok) {
        loadWatchlist();
      }
    } catch (error) {
      console.error('Failed to remove from watchlist:', error);
    }
  };

  const createCustomList = async () => {
    if (!newListName.trim()) return;
    
    try {
      const response = await fetch(`${BACKEND_URL}/api/lists?name=${encodeURIComponent(newListName)}`, {
        method: 'POST',
      });
      
      if (response.ok) {
        setNewListName('');
        loadCustomLists();
      }
    } catch (error) {
      console.error('Failed to create list:', error);
    }
  };

  const deleteCustomList = async (listId) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/lists/${listId}`, {
        method: 'DELETE',
      });
      
      if (response.ok) {
        loadCustomLists();
      }
    } catch (error) {
      console.error('Failed to delete list:', error);
    }
  };

  const addToCustomList = async (listId, anime) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/lists/${listId}/anime`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(anime),
      });
      
      if (response.ok) {
        loadCustomLists();
      }
    } catch (error) {
      console.error('Failed to add to list:', error);
    }
  };

  const removeFromCustomList = async (listId, animeId) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/lists/${listId}/anime/${animeId}`, {
        method: 'DELETE',
      });
      
      if (response.ok) {
        loadCustomLists();
      }
    } catch (error) {
      console.error('Failed to remove from list:', error);
    }
  };

  const isInWatchlist = (animeId) => {
    return watchlist.some(item => item.id === animeId);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    searchAnime(searchQuery);
  };

  const AnimeCard = ({ anime, showActions = true, listId = null }) => (
    <Card className="anime-card group">
      <div className="relative overflow-hidden">
        <img 
          src={anime.image} 
          alt={anime.title}
          className="w-full h-64 object-cover transition-transform duration-300 group-hover:scale-105"
          onError={(e) => {
            e.target.src = 'https://via.placeholder.com/300x400/1a1a1a/dc2626?text=No+Image';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        
        {anime.score && (
          <div className="absolute top-2 right-2 bg-red-600/90 backdrop-blur-sm text-white px-2 py-1 rounded-lg text-sm font-medium flex items-center gap-1">
            <Star className="w-3 h-3 fill-current" />
            {anime.score.toFixed(1)}
          </div>
        )}
      </div>
      
      <div className="p-4">
        <h3 className="font-bold text-lg mb-2 text-white line-clamp-2">{anime.title}</h3>
        
        <div className="flex flex-wrap gap-2 mb-3">
          {anime.genres.slice(0, 3).map((genre, index) => (
            <Badge key={index} variant="secondary" className="text-xs bg-red-900/30 text-red-300 border-red-800">
              {genre}
            </Badge>
          ))}
        </div>
        
        <div className="flex items-center gap-4 text-sm text-gray-400 mb-3">
          {anime.episodes && (
            <div className="flex items-center gap-1">
              <Play className="w-4 h-4" />
              {anime.episodes} eps
            </div>
          )}
          {anime.status && (
            <div className="flex items-center gap-1">
              <Eye className="w-4 h-4" />
              {anime.status.replace('_', ' ')}
            </div>
          )}
        </div>
        
        {anime.synopsis && (
          <p className="text-gray-300 text-sm line-clamp-3 mb-4">{anime.synopsis}</p>
        )}
        
        {showActions && (
          <div className="flex gap-2">
            <Button
              onClick={() => {
                setSelectedAnime(anime);
                setShowAnimeDetail(true);
              }}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white"
            >
              View Details
            </Button>
            
            <Button
              onClick={() => isInWatchlist(anime.id) ? removeFromWatchlist(anime.id) : addToWatchlist(anime)}
              className={`px-3 ${isInWatchlist(anime.id) 
                ? 'bg-red-800 hover:bg-red-900 text-white' 
                : 'bg-gray-800 hover:bg-gray-700 text-gray-300'
              }`}
            >
              <Heart className={`w-4 h-4 ${isInWatchlist(anime.id) ? 'fill-current' : ''}`} />
            </Button>
          </div>
        )}
        
        {listId && (
          <Button
            onClick={() => removeFromCustomList(listId, anime.id)}
            className="w-full mt-2 bg-red-800 hover:bg-red-900 text-white"
          >
            Remove from List
          </Button>
        )}
      </div>
    </Card>
  );

  const AnimeDetailModal = () => (
    <Dialog open={showAnimeDetail} onOpenChange={setShowAnimeDetail}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-black border-red-800">
        {selectedAnime && (
          <div>
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-white">{selectedAnime.title}</DialogTitle>
            </DialogHeader>
            
            <div className="grid md:grid-cols-3 gap-6 mt-4">
              <div className="md:col-span-1">
                <img 
                  src={selectedAnime.image} 
                  alt={selectedAnime.title}
                  className="w-full rounded-lg"
                />
                
                <div className="mt-4 space-y-2">
                  <Button
                    onClick={() => isInWatchlist(selectedAnime.id) ? removeFromWatchlist(selectedAnime.id) : addToWatchlist(selectedAnime)}
                    className={`w-full ${isInWatchlist(selectedAnime.id) 
                      ? 'bg-red-800 hover:bg-red-900' 
                      : 'bg-red-600 hover:bg-red-700'
                    }`}
                  >
                    <Heart className={`w-4 h-4 mr-2 ${isInWatchlist(selectedAnime.id) ? 'fill-current' : ''}`} />
                    {isInWatchlist(selectedAnime.id) ? 'Remove from Watchlist' : 'Add to Watchlist'}
                  </Button>
                  
                  {customLists.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-sm text-gray-400">Add to custom list:</p>
                      {customLists.map(list => (
                        <Button
                          key={list.id}
                          onClick={() => addToCustomList(list.id, selectedAnime)}
                          className="w-full bg-gray-800 hover:bg-gray-700 text-sm"
                        >
                          <Plus className="w-3 h-3 mr-2" />
                          {list.name}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              
              <div className="md:col-span-2">
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {selectedAnime.genres.map((genre, index) => (
                      <Badge key={index} className="bg-red-900/30 text-red-300 border-red-800">
                        {genre}
                      </Badge>
                    ))}
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    {selectedAnime.score && (
                      <div>
                        <span className="text-gray-400">Score:</span>
                        <div className="flex items-center gap-1 text-yellow-400">
                          <Star className="w-4 h-4 fill-current" />
                          {selectedAnime.score.toFixed(1)}/10
                        </div>
                      </div>
                    )}
                    
                    {selectedAnime.episodes && (
                      <div>
                        <span className="text-gray-400">Episodes:</span>
                        <p className="text-white">{selectedAnime.episodes}</p>
                      </div>
                    )}
                    
                    {selectedAnime.status && (
                      <div>
                        <span className="text-gray-400">Status:</span>
                        <p className="text-white">{selectedAnime.status.replace('_', ' ')}</p>
                      </div>
                    )}
                  </div>
                  
                  {selectedAnime.synopsis && (
                    <div>
                      <h4 className="text-lg font-semibold text-white mb-2">Synopsis</h4>
                      <p className="text-gray-300 leading-relaxed">{selectedAnime.synopsis}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );

  return (
    <div className="app">
      <div className="app-content">
        {/* Search Tab */}
        {activeTab === 'search' && (
          <div className="tab-content">
            <div className="search-header">
              <h1 className="page-title">Discover Anime</h1>
              <form onSubmit={handleSearchSubmit} className="search-form">
                <div className="search-input-wrapper">
                  <Search className="search-icon" />
                  <Input
                    type="text"
                    placeholder="Search for anime..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="search-input"
                  />
                </div>
                <Button type="submit" className="search-button" disabled={loading}>
                  {loading ? 'Searching...' : 'Search'}
                </Button>
              </form>
            </div>
            
            <div className="search-results">
              {searchResults.map(anime => (
                <AnimeCard key={anime.id} anime={anime} />
              ))}
              
              {searchResults.length === 0 && searchQuery && !loading && (
                <div className="empty-state">
                  <Search className="w-16 h-16 text-gray-600 mb-4" />
                  <p className="text-gray-400">No anime found for "{searchQuery}"</p>
                </div>
              )}
              
              {searchResults.length === 0 && !searchQuery && (
                <div className="empty-state">
                  <Search className="w-16 h-16 text-gray-600 mb-4" />
                  <p className="text-gray-400">Search for anime to get started!</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* My Lists Tab */}
        {activeTab === 'lists' && (
          <div className="tab-content">
            <h1 className="page-title">My Lists</h1>
            
            <Tabs defaultValue="watchlist" className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-gray-900 border-red-800">
                <TabsTrigger value="watchlist" className="data-[state=active]:bg-red-600">
                  Watchlist ({watchlist.length})
                </TabsTrigger>
                <TabsTrigger value="custom" className="data-[state=active]:bg-red-600">
                  Custom Lists ({customLists.length})
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="watchlist" className="mt-6">
                <div className="anime-grid">
                  {watchlist.map(anime => (
                    <AnimeCard key={anime.id} anime={anime} showActions={false} />
                  ))}
                  
                  {watchlist.length === 0 && (
                    <div className="empty-state col-span-full">
                      <Heart className="w-16 h-16 text-gray-600 mb-4" />
                      <p className="text-gray-400">Your watchlist is empty</p>
                    </div>
                  )}
                </div>
              </TabsContent>
              
              <TabsContent value="custom" className="mt-6">
                <div className="mb-6">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Enter list name..."
                      value={newListName}
                      onChange={(e) => setNewListName(e.target.value)}
                      className="flex-1 bg-gray-900 border-gray-700 text-white"
                    />
                    <Button onClick={createCustomList} className="bg-red-600 hover:bg-red-700">
                      <Plus className="w-4 h-4 mr-2" />
                      Create List
                    </Button>
                  </div>
                </div>
                
                <div className="space-y-8">
                  {customLists.map(list => (
                    <div key={list.id} className="custom-list">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-xl font-bold text-white">{list.name}</h3>
                        <Button
                          onClick={() => deleteCustomList(list.id)}
                          className="bg-red-800 hover:bg-red-900 px-2 py-1"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                      
                      <div className="anime-grid">
                        {list.anime_items.map(anime => (
                          <AnimeCard key={anime.id} anime={anime} showActions={false} listId={list.id} />
                        ))}
                        
                        {list.anime_items.length === 0 && (
                          <div className="empty-state col-span-full">
                            <List className="w-12 h-12 text-gray-600 mb-2" />
                            <p className="text-gray-400 text-sm">This list is empty</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  
                  {customLists.length === 0 && (
                    <div className="empty-state">
                      <List className="w-16 h-16 text-gray-600 mb-4" />
                      <p className="text-gray-400">No custom lists created yet</p>
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="tab-content">
            <h1 className="page-title">Profile</h1>
            
            <Card className="bg-gray-900 border-red-800 p-6">
              <div className="text-center mb-6">
                <div className="w-20 h-20 bg-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <User className="w-10 h-10 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-white">Anime Fan</h2>
                <p className="text-gray-400">Discover and track your favorite anime</p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="stat-card">
                  <div className="stat-number">{watchlist.length}</div>
                  <div className="stat-label">Watchlist Items</div>
                </div>
                
                <div className="stat-card">
                  <div className="stat-number">{customLists.length}</div>
                  <div className="stat-label">Custom Lists</div>
                </div>
                
                <div className="stat-card">
                  <div className="stat-number">
                    {customLists.reduce((total, list) => total + list.anime_items.length, 0)}
                  </div>
                  <div className="stat-label">Total Tracked</div>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Bottom Navigation */}
      <div className="bottom-nav">
        <button
          onClick={() => setActiveTab('search')}
          className={`nav-item ${activeTab === 'search' ? 'active' : ''}`}
        >
          <Search className="nav-icon" />
          <span className="nav-label">Search</span>
        </button>
        
        <button
          onClick={() => setActiveTab('lists')}
          className={`nav-item ${activeTab === 'lists' ? 'active' : ''}`}
        >
          <Heart className="nav-icon" />
          <span className="nav-label">My Lists</span>
        </button>
        
        <button
          onClick={() => setActiveTab('profile')}
          className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`}
        >
          <User className="nav-icon" />
          <span className="nav-label">Profile</span>
        </button>
      </div>

      <AnimeDetailModal />
    </div>
  );
}

export default App;