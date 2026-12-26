# Personal Website

This is a background project of mine to get a personal website running for internship applications in the near future. This is a work in progress, basically everything is subject to change - but the main idea is that the website is going to be centered around mimicking Apple's VisionOS within a web application, which I thought was a nifty idea.

<img width="1491" height="788" alt="image" src="https://github.com/user-attachments/assets/ce31859d-a0d3-415c-9702-679327274a8e" />

## Mobile Tablets and Phones

<img width="432" height="659" alt="image" src="https://github.com/user-attachments/assets/2bbaee8b-f07c-4dc2-b145-6257fda4bdc5" />

## Installing

```sh
git clone https://github.com/trevorflahardy/Personal-Website
cd Personal-Website
npm install
```

## Running

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Compile and Minify for Production

```sh
npm run build
```

## Commits and Releases

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org), such as `fix(router): keep scroll position on back`. A git hook checks each message locally (it is set up on install), and CI checks the commits and title of every pull request.

Merging to `main` deploys the site, then publishes a GitHub release. The commit types decide the version:

| Commit                                        | Release |
| --------------------------------------------- | ------- |
| `feat!:` or a `BREAKING CHANGE:` footer       | Major   |
| `feat:`                                       | Minor   |
| `fix:`, `perf:`                               | Patch   |
| `chore:`, `ci:`, `docs:`, `refactor:`, others | None    |

The git tag is the source of truth for the version, so `package.json` stays at `0.0.0`.

## Visual Previews

Every pull request gets a visual preview: screenshots of each page in both themes on desktop and phone, plus recordings of the intro and of each page. Open the Visual Preview check on the pull request, then its summary, for the link. The check fails if a page throws an error or one of the site's files is missing.

To make one locally, with Playwright available through `NODE_PATH`:

```sh
npm run build
node .github/scripts/capture.cjs preview /p/kew
```

Leave out the route to capture every page.

## Previous Previews

## Progress Tracking

I'm keeping track of my progress as I continue to work on my website. Here are some previous versions as I figure out what I want and what I like. The version tracking is from newest to oldest.

### Version 4

Apr 29th, 2026: Version 4; large updates to UI and all of the pages. With many of my projects I dive into something very new for me, so naturally, I want each page to feel like its own adventure as well.

<img width="1277" height="743" alt="image" src="https://github.com/user-attachments/assets/d4e1496a-b3b4-4a18-8e29-0c9239c63f31" />
<img width="1269" height="745" alt="image" src="https://github.com/user-attachments/assets/9ddb6fc3-c8c5-49ab-8e25-3cc9d08f0619" />
<img width="1278" height="742" alt="image" src="https://github.com/user-attachments/assets/786fb295-600e-4331-95b3-08f9f24c94d2" />
<img width="1286" height="742" alt="image" src="https://github.com/user-attachments/assets/ec7c97e1-5ad6-453d-824c-c3386f8e7ff7" />
<img width="1273" height="750" alt="image" src="https://github.com/user-attachments/assets/2d0f218d-a6ce-477b-9273-f8289b0d5836" />
<img width="1273" height="746" alt="image" src="https://github.com/user-attachments/assets/92550bbd-86f4-4d2a-84d3-9f7f78a8d78f" />
<img width="1492" height="739" alt="image" src="https://github.com/user-attachments/assets/29c1ec3d-1b3c-436b-bb74-8352b5a61e2c" />
<img width="1493" height="746" alt="image" src="https://github.com/user-attachments/assets/b80c513e-d9d7-4beb-b5ca-e676421d2671" />
<img width="1495" height="743" alt="image" src="https://github.com/user-attachments/assets/e9ab59f7-ea5a-409e-9642-0e5e1df945f9" />
<img width="1486" height="737" alt="image" src="https://github.com/user-attachments/assets/b9e711e3-9aee-428e-8ae8-a85dae8e5406" />
<img width="1492" height="766" alt="image" src="https://github.com/user-attachments/assets/dc050731-7a06-45bb-a9c3-aa3c98ba6c16" />


### Version 3

September 21st, 2024: I'm dubbing Version 3 of this project; I feel it's changed enough to constitute a progress update. I still have hopes for the following, which I plan to address in the coming update

- [x] More content on the profile page, like hobbies, education, achievements, and _why_ my personal website looks as it does.
- [x] A cleaner Docuflow page which has the name of "Docuflow" in the title perhaps
- [x] A cleaner Chai introduction which has some better branding elements
- [x] Updating some inconsistencies that are bothering me, specifically the glass on light mode being way too dark.

<img width="1512" alt="image" src="https://github.com/user-attachments/assets/121912df-a28c-4c89-9951-d31d5032433d">
<img width="1512" alt="image" src="https://github.com/user-attachments/assets/17edefdd-a5c4-4a77-a90e-bcea2fefb6c6">
<img width="1512" alt="image" src="https://github.com/user-attachments/assets/203ef4bf-0ec8-48c0-814a-931c293fa7d4">

### Version 2

![Home Page Dark](./previews/homepage_dark_2.png)
![Home Page Light](./previews/homepage_light_2.png)
![Chai Project Page](./previews/project_dark_2.png)
![Chai Project Page](./previews/project_light_2.png)

### Version 1

![Home Page Light](./previews/homepage_light_1.png)
![Chai Project Page](./previews/project_light_1.png)
