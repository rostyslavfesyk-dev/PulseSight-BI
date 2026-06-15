const flowCanvas = document.getElementById("flowChart");

const drawLineChart = (canvas, datasets, labels) => {
  const ctx = canvas.getContext("2d");
  const width = canvas.width = canvas.parentElement.clientWidth - 4;
  const height = canvas.height = canvas.getAttribute("height");
  const padding = 26;

  ctx.clearRect(0, 0, width, height);

  const allValues = datasets.flatMap((d) => d.values);
  const max = Math.max(...allValues) * 1.1;
  const min = Math.min(...allValues) * 0.85;

  ctx.strokeStyle = "#edece7";
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    const y = padding + ((height - padding * 2) / 3) * i;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }

  datasets.forEach((dataset) => {
    ctx.strokeStyle = dataset.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    dataset.values.forEach((value, index) => {
      const x = padding + ((width - padding * 2) / (labels.length - 1)) * index;
      const y = height - padding - ((value - min) / (max - min)) * (height - padding * 2);
      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();
  });

  ctx.font = "12px Space Grotesk";
  ctx.fillStyle = "#6b6b6f";
  labels.forEach((label, index) => {
    const x = padding + ((width - padding * 2) / (labels.length - 1)) * index;
    ctx.fillText(label, x - 10, height - 6);
  });
};

const renderSparks = () => {
  document.querySelectorAll(".spark").forEach((spark) => {
    const values = spark.dataset.values.split(",").map(Number);
    const canvas = document.createElement("canvas");
    canvas.width = spark.clientWidth;
    canvas.height = spark.clientHeight;
    spark.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    ctx.strokeStyle = "#1f9b7e";
    ctx.lineWidth = 2;
    ctx.beginPath();

    const max = Math.max(...values);
    const min = Math.min(...values);

    values.forEach((value, index) => {
      const x = (canvas.width / (values.length - 1)) * index;
      const y = canvas.height - ((value - min) / (max - min)) * (canvas.height - 8) - 4;
      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();
  });
};

const init = () => {
  drawLineChart(
    flowCanvas,
    [
      { values: [320, 356, 312, 380, 402, 388, 420], color: "#1f9b7e" },
      { values: [290, 310, 298, 340, 352, 346, 374], color: "#e05b5b" },
    ],
    ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
  );
  renderSparks();
};

window.addEventListener("load", init);
window.addEventListener("resize", init);
