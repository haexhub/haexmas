from types import SimpleNamespace

CFG = SimpleNamespace(
    W=620.0,
    H=480.0,
    D=160.0,
    t4=4.0,
    t6=6.0,
    kerf=0.15,
    fit=0.10,
    base_y=474.0,
    crown_y=130.0,
    foot_x=10.0,
    open_x0=120.0,
    open_x1=500.0,
    open_top=225.0,
    open_shoulder=445.0,
    rail_x0=30.0,
    rail_x1=590.0,
    rail_y0=100.0,
    rail_y1=130.0,
    rail_gap=40.0,
    layer_z=(8.0, 40.0, 72.0),
    motiv_z=(20.0, 50.0, 80.0, 110.0),
    tower_x0=520.0,
    tower_x1=610.0,
    tower_z=128.0,
)

CFG.cx = (CFG.open_x0 + CFG.open_x1) / 2
CFG.k_open = (CFG.open_shoulder - CFG.open_top) / (CFG.cx - CFG.open_x0) ** 2
CFG.slot6 = CFG.t6 + CFG.fit
CFG.slot4 = CFG.t4 + CFG.fit
CFG.bogen_w = CFG.W - 2 * CFG.foot_x
CFG.bogen_h = CFG.base_y - CFG.crown_y
CFG.open_w = CFG.open_x1 - CFG.open_x0
CFG.open_h = CFG.base_y - CFG.open_top
CFG.motiv_w = CFG.open_w + 20.0
CFG.motiv_h = CFG.base_y - (CFG.open_top - 10.0)
CFG.motiv_k = (CFG.open_shoulder - (CFG.open_top - 10.0)) / (CFG.open_w / 2 + 10.0) ** 2
CFG.rail_len = CFG.rail_x1 - CFG.rail_x0
CFG.rail_drop = CFG.rail_y1 - CFG.rail_y0
CFG.rail_slope = CFG.rail_drop / CFG.rail_len
