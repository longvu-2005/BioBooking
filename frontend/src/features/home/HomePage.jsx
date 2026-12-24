import { useEffect } from "react";
import HomeCapabilitiesSection from "./components/HomeCapabilitiesSection";
import HomeFaqAndCtaSection from "./components/HomeFaqAndCtaSection";
import HomeHeroSection from "./components/HomeHeroSection";
import HomeInteractiveBuilderSection from "./components/HomeInteractiveBuilderSection";
import HomeMeshCanvas from "./components/HomeMeshCanvas";
import HomeNavbar from "./components/HomeNavbar";
import HomePlatformShowcaseSection from "./components/HomePlatformShowcaseSection";
import HomeProblemAndStorySection from "./components/HomeProblemAndStorySection";
import HomeTemplatesSection from "./components/HomeTemplatesSection";
import "./HomePage.css";

function HomePage() {
    useEffect(() => {
        const previousTitle = document.title;
        document.title = "LongBio — Your Business. Your Bio.";
        return () => {
            document.title = previousTitle;
        };
    }, []);

    return (
        <div className="lb-home">
            <HomeMeshCanvas />
            <HomeNavbar />
            <main className="lb-home-main">
                <HomeHeroSection />
                <HomeProblemAndStorySection />
                <HomeTemplatesSection />
                <HomeCapabilitiesSection />
                <HomeInteractiveBuilderSection />
                <HomePlatformShowcaseSection />
                <HomeFaqAndCtaSection />
            </main>
        </div>
    );
}

export default HomePage;
