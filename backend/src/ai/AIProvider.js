class AIProvider {
    get name() {
        throw new Error("AIProvider.name getter must be implemented.");
    }

    // eslint-disable-next-line no-unused-vars
    async generateText(request) {
        throw new Error("AIProvider.generateText() must be implemented.");
    }

    // eslint-disable-next-line no-unused-vars
    async generateJson(request) {
        throw new Error("AIProvider.generateJson() must be implemented.");
    }
}

module.exports = AIProvider;
