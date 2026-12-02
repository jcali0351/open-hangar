import sys; sys.path.insert(0, "tools")
from wp import members
def walk(cat, depth, seen):
    for m in members(cat):
        if m["ns"] == 14:
            if m["title"] not in seen and depth > 0:
                seen.add(m["title"]); print("  " * (3 - depth) + m["title"]); walk(m["title"], depth - 1, seen)
        else: arts.add(m["title"])
arts = set()
walk(sys.argv[1], int(sys.argv[2]), set())
print(len(arts), "articles")
