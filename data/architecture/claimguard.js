// jp4812/Fact-Checker @ a74c26a — frontend/app/page.tsx and backend/app.py.
// Only the text route calls the checker. The URL and file handlers return 501.
export default {
  nodes: {
    web: {
      layer: 0, icon: 'next', title: 'Next.js', subtitle: 'React interface',
      description: 'The text form submits a claim as JSON. The results view presents the verdict, score and arguments that support or challenge the claim.',
    },
    api: {
      layer: 1, icon: 'flask', title: 'Flask', subtitle: 'Text API',
      description: 'POST /fact-check-text checks for a claim and passes it to the Python checker. A separate /generate-reply route turns the analysis into suggested replies.',
    },
    checker: {
      layer: 2, icon: 'python', title: 'Fact check', subtitle: 'Python',
      description: 'The checker adds matching statements to the prompt, parses the model’s JSON response and logs the verdict, category and source type in trends_log.json.',
    },
    lookup: {
      layer: 3, icon: 'search', title: 'TF-IDF', subtitle: 'Local CSV files',
      description: 'Pandas combines two local news datasets. Scikit-learn compares the claim with the indexed statements using cosine similarity and returns the top three matches.',
    },
    model: {
      layer: 3, icon: 'gemini', title: 'Gemini', subtitle: '2.5 Flash',
      description: 'Gemini receives the claim and available local evidence. The backend requests a structured verdict and makes a separate call to classify the topic.',
    },
  },
  connections: [
    ['web', 'api', 'Text claim'],
    ['api', 'checker', 'Validate and analyze'],
    ['checker', 'lookup', 'Find matching statements'],
    ['checker', 'model', 'Claim and retrieved evidence'],
  ],
  decision: 'The server builds the text index when it starts, so requests can reuse it. If the datasets fail to load, the prompt tells Gemini that local evidence is unavailable.',
};
