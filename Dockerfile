# Portfólio 3D + painel /admin (Python puro + SQLite) — pronto para EasyPanel
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PORT=8080 \
    PORTFOLIO_DATA=/app/data \
    PORTFOLIO_UPLOADS=/app/uploads

WORKDIR /app

# só o que o site precisa (o resto fica de fora pelo .dockerignore)
COPY index.html ./
COPY css ./css
COPY js ./js
COPY models ./models
COPY admin ./admin
COPY server ./server
COPY img ./img
COPY favicon.ico site.webmanifest ./

# banco e envios ficam em volumes (montados pelo EasyPanel) para não se perderem a cada deploy
RUN mkdir -p /app/data /app/uploads
VOLUME ["/app/data", "/app/uploads"]

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request,os; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\",\"8080\")}/api/health', timeout=4)"

CMD ["python", "server/app.py"]
