<script setup lang="ts">
import { repo } from './docuflow-data';
</script>

<template>
    <div class="notes">
        <section class="shots">
            <h2>What it looks like when it runs</h2>
            <figure>
                <img src="/docuflow-home.png" width="2984" height="1498" loading="lazy" alt="Docuflow’s home page: a large project name over a short description">
                <figcaption>The front page takes its name, description and colour from one config file.</figcaption>
            </figure>
            <figure class="second">
                <img src="/docuflow-docs.png" width="2984" height="1498" loading="lazy" alt="A Docuflow docs page with a sidebar on the left and a list of headings on the right">
                <figcaption>A docs page. The sidebar comes from the folder, and the list on the right comes from the headings.</figcaption>
            </figure>
        </section>
        <section class="end">
            <h2>The code is still there</h2>
            <p>The editor above was built for this website. The project itself is a React app you can clone, run and pick apart.</p>
            <a :href="repo">See Docuflow on GitHub</a>
        </section>
    </div>
</template>

<style scoped>
.notes { padding: clamp(4rem, 9vw, 8rem) clamp(1.25rem, 4vw, 3.5rem); display: grid; gap: clamp(5rem, 10vw, 9rem); }
h2 { max-width: 16ch; }
figure { margin: 2.5rem 0 0; max-width: 72rem; }
.second { margin-left: auto; }
img { display: block; width: 100%; height: auto; box-shadow: 0 1.5rem 3rem -1rem rgba(30, 5, 0, 0.45); }
figcaption { margin-top: 1rem; max-width: 34rem; }
.end p { margin-top: 1.25rem; max-width: 36rem; }
a { display: inline-flex; align-items: center; min-height: 2.75rem; margin-top: 1rem; font-size: 1.4rem; font-weight: 500; color: inherit; text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 0.25em; }
</style>
