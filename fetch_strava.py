"""
Fetches recent activities from Strava, refreshes the OAuth token,
and writes a cumulative JSON file (data/activities.json) that the
static dashboard reads. Designed to run inside GitHub Actions.
"""
import os
import json
import requests
from datetime import datetime, timezone

CLIENT_ID = os.environ["STRAVA_CLIENT_ID"]
CLIENT_SECRET = os.environ["STRAVA_CLIENT_SECRET"]
REFRESH_TOKEN = os.environ["STRAVA_REFRESH_TOKEN"]

DATA_PATH = "data/activities.json"
TOKEN_URL = "https://www.strava.com/oauth/token"
ACTIVITIES_URL = "https://www.strava.com/api/v3/athlete/activities"


def get_access_token():
    resp = requests.post(TOKEN_URL, data={
        "client_id": CLIENT_ID,
        "client_secret": CLIENT_SECRET,
        "refresh_token": REFRESH_TOKEN,
        "grant_type": "refresh_token",
    })
    resp.raise_for_status()
    return resp.json()["access_token"]


def fetch_all_activities(access_token, per_page=100, max_pages=10):
    headers = {"Authorization": f"Bearer {access_token}"}
    all_acts = []
    for page in range(1, max_pages + 1):
        resp = requests.get(
            ACTIVITIES_URL,
            headers=headers,
            params={"per_page": per_page, "page": page},
        )
        resp.raise_for_status()
        batch = resp.json()
        if not batch:
            break
        all_acts.extend(batch)
        if len(batch) < per_page:
            break
    return all_acts


def simplify(activity):
    return {
        "id": activity["id"],
        "name": activity.get("name"),
        "type": activity.get("type"),
        "start_date": activity.get("start_date_local"),
        "distance_km": round(activity.get("distance", 0) / 1000, 2),
        "moving_time_min": round(activity.get("moving_time", 0) / 60, 1),
        "avg_pace_min_per_km": (
            round((activity.get("moving_time", 0) / 60) / (activity.get("distance", 1) / 1000), 2)
            if activity.get("distance", 0) > 0 else None
        ),
        "avg_hr": activity.get("average_heartrate"),
        "elevation_gain_m": activity.get("total_elevation_gain"),
    }


def main():
    token = get_access_token()
    raw_activities = fetch_all_activities(token)
    simplified = [simplify(a) for a in raw_activities]

    simplified.sort(key=lambda x: x["start_date"] or "", reverse=True)

    output = {
        "last_updated": datetime.now(timezone.utc).isoformat(),
        "activities": simplified,
    }

    os.makedirs(os.path.dirname(DATA_PATH), exist_ok=True)
    with open(DATA_PATH, "w") as f:
        json.dump(output, f, indent=2)

    print(f"Wrote {len(simplified)} activities to {DATA_PATH}")


if __name__ == "__main__":
    main()
