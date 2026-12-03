# JobHub – Job Portal

A responsive job portal built with plain **HTML, CSS and JavaScript** (no frameworks, no build step).

## Features
- Search jobs by title, skill, company and location (live search)
- Filter by job type, category, experience level and minimum salary
- Sort by newest or salary
- Job detail view with description and required skills
- Apply to jobs with a validated application form
- Save / bookmark jobs
- Post new jobs (employer view)
- Saved jobs, applications and posted jobs persist in `localStorage`
- Mobile-friendly layout

## Run
Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
# or
python -m http.server 8080
```

## Structure
```
index.html      # Markup and modals
css/style.css   # Styles
js/data.js      # Seed job data
js/app.js       # App logic (filtering, rendering, forms, storage)
```
