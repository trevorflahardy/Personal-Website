---
name: page-kew
description: Design thesis and rules for the Kew page, a 3D cartoon workshop where robots share out a request. Use when editing src/pages/kew.
---

# Kew

## Thesis

A cartoon of a worker pool. Papers with legs are tasks, four robots are workers, and a robot puts on a different hat for each agent it plays.

## Structure

- `kew-agents.ts` holds the agents, their trigger words and the request splitter.
- `kew-sim.ts` runs the queue. The scene, the task list and the flat fallback all read it.
- `workshop-scene.ts` draws it. `AgentFace.vue` is the same robots as flat SVG.

## Rules

- Always say it is a cartoon and that no model runs.
- Agent names, trigger words, match order, tool names, task states and the pool size copy kew's source. Timing and splitting are made up, and the page says so. Recheck `src/mcp/server.rs` in the kew repo when they change.
- Everything solid has an ink outline and three-step toon shading. Tone mapping stays off so colours stay flat. Outlines need smooth normals, so use rounded shapes.
- Type is Grandstander. Colour is pink wall, blue floor, one colour per agent.
