<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { drivers } from './drivers/driver-data';
import { planned, storageTiers, working } from './baro-content';

const inBaro = ['scd41', 'bh1750'].map((id) => drivers[id]);
const earlier = ['tca9548a', 'ft6336u', 'axp2101', 'aw9523'].map((id) => drivers[id]).filter(Boolean);
const most = storageTiers[0].mbPerYear;
</script>

<template>
    <section class="notes storage snap">
        <div>
            <h2>A year of air fits in 30 MB</h2>
            <p>Baro keeps the last hour in full, then saves the low, high and average for longer and longer stretches. On paper, a 16 GB card would last for centuries.</p>
        </div>
        <dl>
            <div v-for="t in storageTiers" :key="t.name">
                <dt>{{ t.name }}</dt>
                <dd>
                    <span class="bar" :style="{ width: `max(3px, ${(t.mbPerYear / most) * 100}%)` }" />
                    {{ t.label }} a year
                </dd>
            </div>
        </dl>
    </section>

    <section class="status snap">
        <h2>Where it is now</h2>
        <div class="columns">
            <div>
                <h3>Working today</h3>
                <ul><li v-for="w in working" :key="w">{{ w }}</li></ul>
            </div>
            <div>
                <h3>Still to build</h3>
                <ul><li v-for="p in planned" :key="p">{{ p }}</li></ul>
            </div>
        </div>
    </section>

    <section class="notes drivers snap">
        <div>
            <h2>The drivers are open source</h2>
            <p>I wrote each one as its own Rust library, so you can use the sensor without the rest of Baro.</p>
            <a class="code" href="https://github.com/trevorflahardy/baro-rs" target="_blank" rel="noopener">Read the code on GitHub</a>
        </div>
        <div class="lists">
            <div>
                <h3>In Baro today</h3>
                <RouterLink v-for="d in inBaro" :key="d.id" :to="{ name: 'baro-rs-driver', params: { driverId: d.id } }">
                    {{ d.fullName }}
                </RouterLink>
            </div>
            <div>
                <h3>From the first prototype</h3>
                <RouterLink v-for="d in earlier" :key="d.id" :to="{ name: 'baro-rs-driver', params: { driverId: d.id } }">
                    {{ d.fullName }}
                </RouterLink>
            </div>
        </div>
    </section>
</template>

<style scoped>
.notes,
.status { padding: clamp(5rem, 9vw, 8rem) clamp(1.5rem, 7vw, 8rem); min-height: 100dvh; align-content: center; }

.notes {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
    gap: 3rem clamp(3rem, 8vw, 9rem);
    align-items: start;
}
.notes p { margin-top: 1.5rem; max-width: 34rem; }

h3 { margin: 0 0 1rem; font-size: 1.25rem; font-weight: 500; }

dl { margin: 0; display: grid; gap: 1.75rem; }
dt { font-weight: 500; }
dd { margin: 0.4rem 0 0; }
.bar { display: block; height: 2.75rem; margin-bottom: 0.4rem; border-radius: 0.35rem; background: var(--yellow); }

.status { background: var(--yellow); color: #13242c; }
.columns { display: grid; grid-template-columns: 1fr 1fr; gap: 3rem clamp(3rem, 8vw, 9rem); margin-top: 3.5rem; }
.status ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.85rem; max-width: 34rem; }

.lists { display: grid; gap: 2.5rem; }
.lists a { display: block; padding: 0.6rem 0; font-size: 1.35rem; line-height: 1.25; }
.code { display: inline-block; margin-top: 1.75rem; padding: 0.8rem 1.25rem; border-radius: 0.8rem; background: var(--yellow); color: #13242c; font-weight: 500; }
.lists a { text-decoration: underline; text-decoration-color: transparent; text-underline-offset: 0.2em; transition: text-decoration-color 160ms ease-out; }
.lists a:hover, .lists a:focus-visible { text-decoration-color: currentColor; }

@media (max-width: 800px) {
    .notes, .columns { grid-template-columns: minmax(0, 1fr); }
}
</style>
