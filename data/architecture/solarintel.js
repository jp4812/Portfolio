// nisarg-gandhi/latent-space-hackamined @ 3c82082 — frontend/src/services/api.js,
// backend/src/api/{routes,schemas}.py and genai/{llm_client,narrative,rag}.py.
export default {
  nodes: {
    web: {
      layer: 0, icon: 'react', title: 'React', subtitle: 'Fleet dashboard',
      description: 'The risk analyzer uploads a telemetry CSV as form data. The dashboard uses the returned scores and feature contributions to request inverter diagnostics.',
    },
    api: {
      layer: 1, icon: 'fastapi', title: 'FastAPI', subtitle: 'Python API',
      description: 'The /predict_csv route reads rows with pandas and aligns columns with the saved training features. Separate /explain and /query routes handle follow-up requests.',
    },
    model: {
      layer: 2, icon: 'tree', title: 'XGBoost', subtitle: 'Risk scoring',
      description: 'The batch route loads the trained classifier and scores each row. It converts probabilities to percentages and assigns low, medium or high risk.',
    },
    diagnosis: {
      layer: 2, icon: 'chat', title: 'Diagnostics', subtitle: 'Operator Q&A',
      description: 'Python builds a prompt from the selected inverter, risk score, feature contributions and available fleet context. Operators can request an explanation or ask a question.',
    },
    shap: {
      layer: 3, icon: 'chart', title: 'SHAP', subtitle: 'Risk factors',
      description: 'For CSV predictions, TreeExplainer uses the trained model and aligned telemetry to measure each feature’s contribution. The API ranks these by absolute impact.',
    },
    gemini: {
      layer: 3, icon: 'gemini', title: 'Gemini', subtitle: '2.5 Flash',
      description: 'When configured, Gemini writes a diagnostic narrative or answers an operator’s question. The explanation route has a local fallback if the model is unavailable.',
    },
  },
  connections: [
    ['web', 'api', 'CSV upload or diagnostic request'],
    ['api', 'model', 'Aligned telemetry'],
    ['model', 'shap', 'Trained trees for feature attribution'],
    ['api', 'diagnosis', 'Selected inverter and prediction context'],
    ['diagnosis', 'gemini', 'Diagnostic prompt'],
  ],
  decision: 'Prediction and explanation run in separate requests. The dashboard can display risk scores and their main drivers without waiting for a generated narrative.',
};
