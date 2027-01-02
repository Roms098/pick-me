"""Fetch the CC0 models and textures from Poly Haven into the work folder: cd <work folder> && python3 fetch.py"""
import json, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
MODELS = """old_bed_frame GothicBed_01 vintage_day_bed painted_wooden_cabinet painted_wooden_cabinet_02 wooden_bookshelf_worn steel_frame_shelves_03 Sofa_01 sofa_02 WoodenTable_01 wooden_table_02 dining_table electric_stove drawer_cabinet covered_car trashbag street_lamp_01 stone_fire_pit wooden_crate_02 planter_box_02 old_tyre cardboard_box_01 concrete_road_barrier rusted_spade_01 watering_can_metal_01 metal_jerrycan metal_toolbox hatchet machete baseball_bat service_pistol medical_box russian_food_cans_01 plastic_bottle_gallon wine_bottles_01 shrub_02 shrub_04 fern_02 weed_plant_02 nettle_plant tree_stump_01 dead_tree_trunk dead_quiver_trunk boulder_01 rock_07 Barrel_01 wooden_military_crate brass_pot_01 sweet_potato yellow_onion fishermans_hat wooden_bucket_01 utility_box_01 television_02 wooden_ladder dining_chair_02 cement_bag compost_bag_02 wooden_lantern_01 tree_small_02 island_tree_02 searsia_lucida fir_sapling_medium jacaranda_tree shrub_sorrel_01 grass_bermuda_01 grass_medium_02 shrub_03 shrub_01 dry_branches_medium_01 dead_tree_trunk_02""".split()
TEXTURES = """forest_ground_04 sparse_grass leafy_grass withered_grass grass_path_2 asphalt_02 asphalt_04 road_damaged_clean worn_asphalt pavement_02 concrete_pavement_02 concrete_pavers_02 pavement_06 snow_02 snow_03 dirt brown_mud_02 farm_soil brown_mud_leaves_01 forest_leaves_03 laminate_floor_02 old_wood_floor old_wooden_floor_02 plank_flooring_04 floor_tiles_06 old_linoleum_flooring_01 red_brick_03 brick_wall_10 factory_brick large_red_bricks weathered_plank_siding white_planks_clean distressed_painted_planks blue_painted_planks roof_07 roof_09 grey_roof_01 roof_slates_02 roof_tiles_14 corrugated_iron_02 rusty_corrugated_iron rusty_metal_02 rusty_painted_metal green_metal_rust decrepit_wallpaper plastered_wall_04 worn_plaster_wall peeling_painted_wall weathered_brown_planks wood_planks_grey denim_fabric brown_leather jersey_melange poly_wool_herringbone bark_brown_02 rock_face cotton_jersey""".split()
API = 'https://api.polyhaven.com/files/'
def req(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-tool'}), timeout=60).read()
def get(u, p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'wb').write(req(u))
def model(n):
    q = json.loads(req(API + n))['gltf']['1k']['gltf']; get(q['url'], 'dl/%s/%s.gltf' % (n, n))
    for k, v in q['include'].items():
        if '..' not in k and not k.startswith('/'): get(v['url'], 'dl/%s/%s' % (n, k))
def texture(n): get(json.loads(req(API + n))['Diffuse']['1k']['jpg']['url'], 'tx/%s/d.jpg' % n)
def safe(j):
    try: j[0](j[1])
    except Exception as e: print(j[1], 'failed:', str(e)[:80])
with ThreadPoolExecutor(8) as ex: list(ex.map(safe, [(model, n) for n in MODELS] + [(texture, n) for n in TEXTURES]))
