from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx
import os
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime

app = FastAPI(title="Anime List API")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Anilist GraphQL endpoint
ANILIST_URL = "https://graphql.anilist.co"

# Pydantic models
class AnimeSearchRequest(BaseModel):
    query: str
    page: int = 1
    per_page: int = 20

class AnimeListItem(BaseModel):
    id: int
    title: str
    image: str
    synopsis: Optional[str] = None
    score: Optional[float] = None
    status: Optional[str] = None
    episodes: Optional[int] = None
    genres: List[str] = []

class CustomList(BaseModel):
    id: str
    name: str
    anime_items: List[AnimeListItem] = []
    created_at: str

# In-memory storage (replace with database in production)
user_data = {
    "watchlist": [],
    "custom_lists": []
}

@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "service": "anime-list-api"}

@app.post("/api/anime/search")
async def search_anime(request: AnimeSearchRequest):
    """Search anime using Anilist GraphQL API"""
    
    # GraphQL query for anime search
    query = """
    query ($search: String, $page: Int, $perPage: Int) {
        Page(page: $page, perPage: $perPage) {
            pageInfo {
                total
                currentPage
                lastPage
                hasNextPage
            }
            media(search: $search, type: ANIME, sort: POPULARITY_DESC) {
                id
                title {
                    romaji
                    english
                    native
                }
                coverImage {
                    large
                    medium
                }
                description
                averageScore
                status
                episodes
                genres
                startDate {
                    year
                    month
                    day
                }
                endDate {
                    year
                    month
                    day
                }
            }
        }
    }
    """
    
    variables = {
        "search": request.query,
        "page": request.page,
        "perPage": request.per_page
    }
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                ANILIST_URL,
                json={"query": query, "variables": variables},
                headers={"Content-Type": "application/json"}
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=response.status_code, detail="Failed to fetch from Anilist")
            
            data = response.json()
            
            if "errors" in data:
                raise HTTPException(status_code=400, detail=data["errors"])
            
            # Transform the response
            anime_list = []
            for media in data["data"]["Page"]["media"]:
                # Get the best available title
                title = (media["title"]["english"] or 
                        media["title"]["romaji"] or 
                        media["title"]["native"] or 
                        "Unknown Title")
                
                # Clean up description
                description = media.get("description", "")
                if description:
                    # Remove HTML tags and limit length
                    import re
                    description = re.sub(r'<[^>]+>', '', description)
                    if len(description) > 300:
                        description = description[:300] + "..."
                
                anime_item = AnimeListItem(
                    id=media["id"],
                    title=title,
                    image=media["coverImage"]["large"] or media["coverImage"]["medium"],
                    synopsis=description,
                    score=media["averageScore"] / 10 if media["averageScore"] else None,
                    status=media["status"],
                    episodes=media["episodes"],
                    genres=media["genres"] or []
                )
                anime_list.append(anime_item)
            
            return {
                "results": anime_list,
                "pagination": data["data"]["Page"]["pageInfo"]
            }
            
    except httpx.RequestError as e:
        raise HTTPException(status_code=500, detail=f"Request failed: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.get("/api/anime/{anime_id}")
async def get_anime_details(anime_id: int):
    """Get detailed information about a specific anime"""
    
    query = """
    query ($id: Int) {
        Media(id: $id, type: ANIME) {
            id
            title {
                romaji
                english
                native
            }
            coverImage {
                large
                medium
            }
            bannerImage
            description
            averageScore
            status
            episodes
            genres
            studios {
                nodes {
                    name
                }
            }
            startDate {
                year
                month
                day
            }
            endDate {
                year
                month
                day
            }
            season
            seasonYear
            duration
            source
        }
    }
    """
    
    variables = {"id": anime_id}
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                ANILIST_URL,
                json={"query": query, "variables": variables},
                headers={"Content-Type": "application/json"}
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=response.status_code, detail="Failed to fetch from Anilist")
            
            data = response.json()
            
            if "errors" in data:
                raise HTTPException(status_code=400, detail=data["errors"])
            
            media = data["data"]["Media"]
            
            # Transform the response
            title = (media["title"]["english"] or 
                    media["title"]["romaji"] or 
                    media["title"]["native"] or 
                    "Unknown Title")
            
            # Clean up description
            description = media.get("description", "")
            if description:
                import re
                description = re.sub(r'<[^>]+>', '', description)
            
            return {
                "id": media["id"],
                "title": title,
                "image": media["coverImage"]["large"] or media["coverImage"]["medium"],
                "banner": media.get("bannerImage"),
                "synopsis": description,
                "score": media["averageScore"] / 10 if media["averageScore"] else None,
                "status": media["status"],
                "episodes": media["episodes"],
                "genres": media["genres"] or [],
                "studios": [studio["name"] for studio in media.get("studios", {}).get("nodes", [])],
                "start_date": media.get("startDate"),
                "end_date": media.get("endDate"),
                "season": media.get("season"),
                "season_year": media.get("seasonYear"),
                "duration": media.get("duration"),
                "source": media.get("source")
            }
            
    except httpx.RequestError as e:
        raise HTTPException(status_code=500, detail=f"Request failed: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

# Watchlist endpoints
@app.get("/api/watchlist")
async def get_watchlist():
    """Get user's watchlist"""
    return {"watchlist": user_data["watchlist"]}

@app.post("/api/watchlist")
async def add_to_watchlist(anime: AnimeListItem):
    """Add anime to watchlist"""
    # Check if already in watchlist
    if any(item.id == anime.id for item in user_data["watchlist"]):
        raise HTTPException(status_code=400, detail="Anime already in watchlist")
    
    user_data["watchlist"].append(anime)
    return {"message": "Added to watchlist", "anime": anime}

@app.delete("/api/watchlist/{anime_id}")
async def remove_from_watchlist(anime_id: int):
    """Remove anime from watchlist"""
    user_data["watchlist"] = [item for item in user_data["watchlist"] if item.id != anime_id]
    return {"message": "Removed from watchlist"}

# Custom lists endpoints
@app.get("/api/lists")
async def get_custom_lists():
    """Get all custom lists"""
    return {"lists": user_data["custom_lists"]}

@app.post("/api/lists")
async def create_custom_list(name: str):
    """Create a new custom list"""
    new_list = CustomList(
        id=str(uuid.uuid4()),
        name=name,
        anime_items=[],
        created_at=datetime.now().isoformat()
    )
    user_data["custom_lists"].append(new_list)
    return {"message": "List created", "list": new_list}

@app.delete("/api/lists/{list_id}")
async def delete_custom_list(list_id: str):
    """Delete a custom list"""
    user_data["custom_lists"] = [lst for lst in user_data["custom_lists"] if lst.id != list_id]
    return {"message": "List deleted"}

@app.post("/api/lists/{list_id}/anime")
async def add_anime_to_list(list_id: str, anime: AnimeListItem):
    """Add anime to a custom list"""
    for lst in user_data["custom_lists"]:
        if lst.id == list_id:
            # Check if already in list
            if any(item.id == anime.id for item in lst.anime_items):
                raise HTTPException(status_code=400, detail="Anime already in this list")
            
            lst.anime_items.append(anime)
            return {"message": "Added to list", "anime": anime}
    
    raise HTTPException(status_code=404, detail="List not found")

@app.delete("/api/lists/{list_id}/anime/{anime_id}")
async def remove_anime_from_list(list_id: str, anime_id: int):
    """Remove anime from a custom list"""
    for lst in user_data["custom_lists"]:
        if lst.id == list_id:
            lst.anime_items = [item for item in lst.anime_items if item.id != anime_id]
            return {"message": "Removed from list"}
    
    raise HTTPException(status_code=404, detail="List not found")

@app.put("/api/lists/{list_id}/reorder")
async def reorder_list(list_id: str, anime_ids: List[int]):
    """Reorder anime in a custom list"""
    for lst in user_data["custom_lists"]:
        if lst.id == list_id:
            # Create new ordered list
            anime_dict = {item.id: item for item in lst.anime_items}
            lst.anime_items = [anime_dict[anime_id] for anime_id in anime_ids if anime_id in anime_dict]
            return {"message": "List reordered"}
    
    raise HTTPException(status_code=404, detail="List not found")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)