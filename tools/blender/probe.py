# 只读探测：Blender 版本、渲染设备、MCP 插件开了哪些功能。不修改场景。
import bpy

info = {
    "version": ".".join(str(v) for v in bpy.app.version),
    "file": bpy.data.filepath or "(未保存的默认场景)",
    "engine": bpy.context.scene.render.engine,
    "objects": [o.name for o in bpy.data.objects],
}
sc = bpy.context.scene
for key in ("blendermcp_use_polyhaven", "blendermcp_use_hyper3d", "blendermcp_use_sketchfab", "blendermcp_use_hunyuan3d", "blendermcp_server_running", "blendermcp_port"):
    if hasattr(sc, key):
        info[key] = getattr(sc, key)
info["addons"] = sorted(a for a in bpy.context.preferences.addons.keys() if "mcp" in a.lower() or "blender" in a.lower())[:10]
print(info)
