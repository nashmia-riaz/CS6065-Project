"""
Player position heatmaps for the CS6065 platformer study.

Makes two figures:
  1. positions_by_group.png         - all positions, odd IDs vs even IDs
  2. positions_after_first_ship.png - positions from each player's first Ship interaction on

And two tables:
  interactions_deduplicated.csv - interactions with exact duplicate rows removed
  player_summary.csv            - one row per player session

Usage
  python make_heatmaps.py positions.csv interactions.csv
  python make_heatmaps.py positions.csv interactions.csv --exclude 001,002,003 --first-run-only
  python make_heatmaps.py positions.csv interactions.csv --map level_map.png --bounds level_map_bounds.json

Map overlay (pick one way to line the picture up with the positions)
  --map level.png --bounds level_map_bounds.json   bounds file from Tools > Capture Level Map in Unity
  --map level.png --extent XMIN XMAX YMIN YMAX      world coordinates of the picture's edges
  --map level.png --calibrate 120,410=-31,0 1830,415=203,0
                    two points: pixel x,y in the picture = world x,y in the game
  --map-style gray|color   map in grey (default) or its own colours
  --map-alpha 0.6          map opacity
  --no-labels              hide POI / Ship markers
  --figures before         make only some figures: groups, before, after

Options
  --cell 4          heatmap cell size in world units
  --out output      folder for the results
  --keep-test       keep test IDs with no digits in them (e.g. "editor")
  --exclude         user IDs to leave out (e.g. pilot sessions)
  --first-run-only  if a player reloaded and played again, keep only their first run

Data format (CSV, header row optional)
  positions:    userID, level, x, y, time
  interactions: userID, level, objectID, action, x, y, time
"""

import argparse
import json
import os
import re
import textwrap

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from matplotlib.colors import LinearSegmentedColormap

try:
    from scipy.ndimage import gaussian_filter
except ImportError:
    gaussian_filter = None

POS_COLS = ["userID", "level", "x", "y", "time"]
INT_COLS = ["userID", "level", "objectID", "action", "x", "y", "time"]

# The first position sample of a run is logged at about 3 s; a time at or below this
# marks the start of a new run (the player reloaded the page with the same ID).
SESSION_START_MAX = 3.5

# Heat ramp, low to high: yellow -> orange -> red -> dark red
HEAT = ["#ffe873", "#ffc93c", "#ffa01c", "#f86f12", "#e2401b", "#b81d1d", "#7d0b16"]
INK = "#1f1f1f"
MUTED = "#6b6b6b"


# ---------------------------------------------------------------- loading

def load(path, cols):
    df = pd.read_csv(path, header=None, dtype=str)
    if str(df.iloc[0, 0]).strip().lower() == "userid":   # file has a header row
        df = df.iloc[1:].reset_index(drop=True)
    df = df.iloc[:, :len(cols)]
    df.columns = cols
    for c in ("x", "y", "time"):
        df[c] = pd.to_numeric(df[c])
    df["userID"] = df["userID"].str.strip()
    df["row"] = np.arange(len(df))     # original upload order
    return df


def parity_group(user_id):
    digits = re.sub(r"\D", "", user_id)
    if not digits:
        return None
    return "even" if int(digits) % 2 == 0 else "odd"


def add_sessions(pos):
    """Number each run per user. A new run starts when time drops back to ~3 s."""
    pos = pos.sort_values("row").copy()
    starts = (pos["time"] <= SESSION_START_MAX).astype(int)
    pos["session"] = starts.groupby(pos["userID"]).cumsum().clip(lower=1)
    return pos


def assign_interaction_sessions(inter, pos):
    """For users with more than one run, give each interaction to the run whose
    position (at the nearest sample in time) was closest to where it happened."""
    inter = inter.copy()
    inter["session"] = 1
    for uid, upos in pos.groupby("userID"):
        sessions = upos["session"].unique()
        if len(sessions) < 2:
            continue
        mask = inter["userID"] == uid
        chosen = []
        for _, r in inter[mask].iterrows():
            best, best_d = sessions[0], np.inf
            for s in sessions:
                sp = upos[upos["session"] == s]
                near = sp.iloc[(sp["time"] - r["time"]).abs().argmin()]
                d = np.hypot(near["x"] - r["x"], near["y"] - r["y"])
                if d < best_d:
                    best, best_d = s, d
            chosen.append(best)
        inter.loc[mask, "session"] = chosen
    return inter


# ---------------------------------------------------------------- heatmaps

def make_cmap():
    cmap = LinearSegmentedColormap.from_list("heat", HEAT, N=256)
    colors = cmap(np.linspace(0, 1, 256))
    colors[:, 3] = np.clip(np.linspace(0, 1, 256) * 2.2, 0, 0.92)   # near zero fades out
    return LinearSegmentedColormap.from_list("heat_alpha", colors)


def density(df, bounds, cell, n_players):
    xe = np.arange(bounds["xmin"], bounds["xmax"] + cell, cell)
    ye = np.arange(bounds["ymin"], bounds["ymax"] + cell, cell)
    h, _, _ = np.histogram2d(df["x"], df["y"], bins=[xe, ye])
    h = h / max(n_players, 1)
    if gaussian_filter is not None:
        h = gaussian_filter(h, sigma=1.0)
    return h.T, xe, ye


def landmarks(inter):
    """Median logged position of each POI and the Ship, for labelling."""
    return inter.groupby("objectID")[["x", "y"]].median()


def draw_figure(panels, bounds, cell, path, title, caveat, map_img, marks, all_pos,
                map_style="gray", map_alpha=0.6, show_marks=True):
    cmap = make_cmap()
    dens = [density(p["data"], bounds, cell, p["n"]) for p in panels]
    vmax = max(d[0].max() for d in dens) or 1

    w = bounds["xmax"] - bounds["xmin"]
    hgt = bounds["ymax"] - bounds["ymin"]
    fig_w = 11
    panel_h = max(fig_w * 0.8 * hgt / w, 1.2) + 0.45
    fig, axes = plt.subplots(len(panels), 1, figsize=(fig_w, panel_h * len(panels) + 1.4),
                             squeeze=False, layout="constrained")
    extent = [bounds["xmin"], bounds["xmax"], bounds["ymin"], bounds["ymax"]]

    for ax, p, (h, xe, ye) in zip(axes[:, 0], panels, dens):
        if map_img is not None:
            if map_style == "color" and map_img.ndim == 3:
                ax.imshow(map_img[..., :3], extent=extent, alpha=map_alpha, origin="upper", zorder=0)
            else:
                gray = map_img[..., :3].mean(axis=2) if map_img.ndim == 3 else map_img
                ax.imshow(gray, extent=extent, cmap="gray", alpha=map_alpha, origin="upper", zorder=0)
        else:
            ax.set_facecolor("#f7f7f7")
            ax.scatter(all_pos["x"], all_pos["y"], s=3, color="#d6d6d6", lw=0, zorder=1)

        im = ax.imshow(h, extent=[xe[0], xe[-1], ye[0], ye[-1]], origin="lower",
                       cmap=cmap, vmin=0, vmax=vmax, interpolation="bilinear", zorder=2)

        if show_marks and p.get("marks", True):
            for name, r in marks.iterrows():
                ax.scatter(r["x"], r["y"], s=36, facecolor="white", edgecolor=INK, lw=1, zorder=3)
                ax.annotate(name, (r["x"], r["y"]), xytext=(0, 7), textcoords="offset points",
                            ha="center", fontsize=8, color=INK, zorder=4)

        ax.set_xlim(extent[0], extent[1])
        ax.set_ylim(extent[2], extent[3])
        ax.set_aspect("equal")
        ax.set_title(p["label"], loc="left", fontsize=10, color=INK)
        ax.tick_params(labelsize=7, colors=MUTED)
        for s in ax.spines.values():
            s.set_color("#cfcfcf")

    cbar = fig.colorbar(im, ax=axes[:, 0].tolist(), orientation="horizontal",
                        fraction=0.05, pad=0.02, aspect=60, shrink=0.6, location="bottom")
    cbar.set_label("Position samples per player (smoothed)", fontsize=8, color=MUTED)
    cbar.ax.tick_params(labelsize=7, colors=MUTED)
    cbar.outline.set_visible(False)

    if title:
        fig.suptitle(title, x=0.02, ha="left", fontsize=12, color=INK)
    if caveat:
        fig.text(0.02, -0.02, textwrap.fill(caveat, 140), fontsize=7.5, color=MUTED, ha="left", va="top")
    fig.savefig(path, dpi=200, bbox_inches="tight")
    plt.close(fig)


def bounds_from_points(points, width, height):
    """Work out the map's world bounds from two reference points 'px,py=wx,wy'.
    Pixel y counts down from the top of the picture; world y counts up."""
    (p1, w1), (p2, w2) = [[tuple(map(float, side.split(","))) for side in pt.split("=")] for pt in points]
    if p1[0] == p2[0]:
        raise SystemExit("--calibrate: the two points need different pixel x positions")
    sx = (w2[0] - w1[0]) / (p2[0] - p1[0])               # world units per pixel, horizontally
    if abs(p2[1] - p1[1]) >= 5 and w2[1] != w1[1]:
        sy = (w2[1] - w1[1]) / (p1[1] - p2[1])           # world units per pixel, vertically
    else:
        sy = sx                                          # points on one level: assume square pixels
    xmin = w1[0] - p1[0] * sx
    ymax = w1[1] + p1[1] * sy
    return dict(xmin=xmin, xmax=xmin + width * sx, ymin=ymax - height * sy, ymax=ymax)


# ---------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("positions")
    ap.add_argument("interactions")
    ap.add_argument("--map")
    ap.add_argument("--bounds", help="JSON file with xmin, xmax, ymin, ymax of the map picture")
    ap.add_argument("--extent", nargs=4, type=float, metavar=("XMIN", "XMAX", "YMIN", "YMAX"),
                    help="world coordinates of the map picture's left, right, bottom and top edges")
    ap.add_argument("--calibrate", nargs=2, metavar="PX,PY=WX,WY",
                    help="two points on the map picture: pixel position = world position, "
                         "e.g. 120,410=-31,0 1830,415=203,0")
    ap.add_argument("--map-style", choices=["gray", "color"], default="gray",
                    help="draw the map in grey (default, heat stands out more) or in its own colours")
    ap.add_argument("--map-alpha", type=float, default=0.6, help="map opacity, 0-1 (default 0.6)")
    ap.add_argument("--no-labels", action="store_true", help="hide the POI / Ship markers and labels")
    ap.add_argument("--figures", default="groups,before,after",
                    help="which figures to make: any of groups, before, after (comma-separated)")
    ap.add_argument("--cell", type=float, default=4.0)
    ap.add_argument("--out", default="output")
    ap.add_argument("--keep-test", action="store_true")
    ap.add_argument("--exclude", default="", help="comma-separated user IDs to leave out, e.g. 001,002")
    ap.add_argument("--first-run-only", action="store_true",
                    help="if a player reloaded and played again, keep only their first run")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)

    pos = load(a.positions, POS_COLS)
    inter = load(a.interactions, INT_COLS)

    for df in (pos, inter):
        df["group"] = df["userID"].map(parity_group)
    if not a.keep_test:
        dropped = sorted(set(pos.loc[pos["group"].isna(), "userID"]))
        if dropped:
            print("Left out test IDs with no digits:", ", ".join(dropped))
        pos = pos[pos["group"].notna()]
        inter = inter[inter["group"].notna()]

    if a.exclude:
        ex = [u.strip() for u in a.exclude.split(",") if u.strip()]
        print("Excluded by request:", ", ".join(ex))
        pos = pos[~pos["userID"].isin(ex)]
        inter = inter[~inter["userID"].isin(ex)]

    # 1. exact duplicates out
    n_before = len(inter)
    key = INT_COLS
    inter = inter.drop_duplicates(subset=key, keep="first")
    pos = pos.drop_duplicates(subset=POS_COLS, keep="first")
    print(f"Interactions: {n_before} rows -> {len(inter)} after removing exact duplicates")

    # 2. runs per player
    pos = add_sessions(pos)
    inter = assign_interaction_sessions(inter, pos)
    multi = pos.groupby("userID")["session"].nunique()
    for uid, n in multi[multi > 1].items():
        print(f"Player {uid} played {n} runs; " +
              ("only the first is kept." if a.first_run_only else "each run is handled separately."))
    if a.first_run_only:
        pos = pos[pos["session"] == 1]
        inter = inter[inter["session"] == 1]

    inter.drop(columns=["row"]).sort_values(["userID", "session", "time"]).to_csv(
        os.path.join(a.out, "interactions_deduplicated.csv"), index=False)

    # 3. first ship interaction per run
    ship = inter[inter["objectID"] == "Ship"]
    first_ship = ship.groupby(["userID", "session"])["time"].min().rename("first_ship")
    after = pos.merge(first_ship.reset_index(), on=["userID", "session"], how="inner")
    after = after[after["time"] >= after["first_ship"]]

    # summary table
    end = inter[inter["action"] == "EndGame"].groupby(["userID", "session"])["time"].min().rename("endgame")
    pois = (inter[inter["objectID"].str.startswith("POI")]
            .groupby(["userID", "session"])["objectID"].nunique().rename("POIs_visited"))
    summ = (pos.groupby(["userID", "session", "group"]).size().rename("position_rows").reset_index()
            .merge(first_ship.reset_index(), how="left").merge(end.reset_index(), how="left")
            .merge(pois.reset_index(), how="left"))
    summ["POIs_visited"] = summ["POIs_visited"].fillna(0).astype(int)
    summ.to_csv(os.path.join(a.out, "player_summary.csv"), index=False)

    # bounds and map
    map_img = plt.imread(a.map) if a.map else None
    if a.bounds:
        with open(a.bounds) as f:
            bounds = json.load(f)
    elif a.extent:
        bounds = dict(zip(["xmin", "xmax", "ymin", "ymax"], a.extent))
    elif a.calibrate:
        if map_img is None:
            ap.error("--calibrate needs --map")
        bounds = bounds_from_points(a.calibrate, map_img.shape[1], map_img.shape[0])
    elif map_img is not None:
        ap.error("--map needs one of --bounds, --extent or --calibrate to line the picture up with positions")
    else:
        pad = a.cell * 2
        bounds = dict(xmin=pos["x"].min() - pad, xmax=pos["x"].max() + pad,
                      ymin=pos["y"].min() - pad, ymax=pos["y"].max() + pad)
    if map_img is not None:
        print("Map covers x {xmin:.1f} to {xmax:.1f}, y {ymin:.1f} to {ymax:.1f}".format(**bounds))
        outside = ((pos["x"] < bounds["xmin"]) | (pos["x"] > bounds["xmax"]) |
                   (pos["y"] < bounds["ymin"]) | (pos["y"] > bounds["ymax"])).mean()
        if outside > 0.01:
            print(f"Warning: {outside:.0%} of positions fall outside the map. Check the alignment.")
    style = dict(map_style=a.map_style, map_alpha=a.map_alpha, show_marks=not a.no_labels)
    wanted = {f.strip() for f in a.figures.split(",")}

    marks = landmarks(inter)
    n = pos.groupby("group")["userID"].nunique()
    n_after = after.groupby("group")["userID"].nunique()

    sampling_note = ("Positions are logged at most every 3 s and only after the player moves 5+ units, "
                     "so darker areas show where players travelled most, not where they stood still.")

    if "groups" in wanted: draw_figure(
        [dict(data=pos[pos["group"] == "odd"], n=n.get("odd", 0),
              label=f"Odd IDs, POIs shown (n = {n.get('odd', 0)})"),
         dict(data=pos[pos["group"] == "even"], n=n.get("even", 0),
              label=f"Even IDs, POIs hidden (n = {n.get('even', 0)})")],
        bounds, a.cell, os.path.join(a.out, "positions_by_group.png"),
        "Player positions by group", sampling_note, map_img, marks, pos, **style)

    if "after" in wanted: draw_figure(
        [dict(data=after[after["group"] == "odd"], n=n_after.get("odd", 0),
              label=f"Odd IDs, POIs shown (n = {n_after.get('odd', 0)})"),
         dict(data=after[after["group"] == "even"], n=n_after.get("even", 0),
              label=f"Even IDs, POIs hidden (n = {n_after.get('even', 0)})")],
        bounds, a.cell, os.path.join(a.out, "positions_after_first_ship.png"),
        "Player positions after their first Ship interaction",
        sampling_note + " Each run starts at that player's first Ship interaction.",
        map_img, marks, pos, **style)

    before = pos.merge(first_ship.reset_index(), on=["userID", "session"], how="inner")
    before = before[before["time"] <= before["first_ship"]]
    n_before = before.groupby("group")["userID"].nunique()
    if "before" in wanted: draw_figure(
        [dict(data=before[before["group"] == "odd"], n=n_before.get("odd", 0),
              label=f"Odd IDs, POIs shown (n = {n_before.get('odd', 0)})"),
         dict(data=before[before["group"] == "even"], n=n_before.get("even", 0),
              label=f"Even IDs, POIs hidden (n = {n_before.get('even', 0)})")],
        bounds, a.cell, os.path.join(a.out, "positions_before_first_ship.png"),
        "Player positions before their first Ship interaction",
        sampling_note + " Each run ends at that player's first Ship interaction.",
        map_img, marks, pos, **style)

    print("Saved to", os.path.abspath(a.out))


if __name__ == "__main__":
    main()
