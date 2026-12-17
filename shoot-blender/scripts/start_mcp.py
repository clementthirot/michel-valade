# Lance Blender avec le serveur MCP actif (sans modifier les préférences enregistrées)
import bpy, addon_utils
try:
    addon_utils.enable("bl_ext.user_default.mcp", default_set=True, persistent=False)
except Exception as e:
    print("enable failed", e)
def _s():
    try:
        bpy.ops.blmcp.server_start()
        print("MCP server started")
    except Exception as e:
        print("MCP start failed", e)
    return None
bpy.app.timers.register(_s, first_interval=3.0)
