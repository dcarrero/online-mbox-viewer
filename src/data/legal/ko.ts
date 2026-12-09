import type { LegalContent } from "./types";
import { legalUpdated } from "./updated";

const UPDATED = legalUpdated("ko");

export const ko: LegalContent = {
  privacy: {
    title: "개인정보 처리방침",
    updated: UPDATED,
    description:
      "Online Mbox Viewer는 .mbox 파일을 전적으로 브라우저 안에서 읽습니다. 어떤 것도 업로드되거나 저장되거나 공유되지 않습니다.",
    intro:
      "Online Mbox Viewer는 .mbox 이메일 아카이브를 읽기 위한 무료 브라우저 기반 도구입니다. 이 방침은 웹사이트가 처리하는 (아주 적은 양의) 데이터를 설명합니다. 간단히 말하면, 여러분의 이메일 파일은 절대 기기를 벗어나지 않습니다.",
    sections: [
      {
        heading: "파일은 로컬에서 처리됩니다",
        paragraphs: [
          ".mbox 파일을 열면 브라우저를 사용해 기기에서 직접 읽힙니다. 파일은 여러분의 컴퓨터 메모리 안에서 구문 분석되며, 어떤 서버에도 업로드되지 않고, 그 내용을 우리가 보거나 저장하거나 전송하는 일은 결코 없습니다.",
          "계정도, 로그인도, 여러분의 이메일을 다루는 백엔드도 없습니다. 페이지를 닫거나 새로 고치면 파일은 메모리에서 사라집니다.",
        ],
      },
      {
        heading: "웹사이트 자체가 수집하는 것",
        paragraphs: [
          "웹사이트는 기본적으로 쿠키 없는 모드(Consent Mode v2)로 Google Analytics 4를 사용합니다. 쿠키 배너에서 명시적으로 동의하지 않는 한 분석 쿠키는 설정되지 않습니다. IP 주소는 익명화됩니다.",
          "또한 호스팅 제공업체의 Cloudflare Web Analytics를 사용해 페이지 방문 수를 집계합니다. 쿠키를 설정하지 않고 브라우저에 아무것도 저장하지 않으며 여러 사이트에 걸쳐 사용자를 추적하지 않으므로, 쿠키 선택과 관계없이 작동합니다. Google Analytics와 마찬가지로 파일 내용은 절대 보지 않습니다.",
          "색상 테마(밝게/어둡게)와 쿠키 선택에 대한 작은 환경설정을 브라우저의 localStorage에 저장합니다. 이 값들은 결코 브라우저를 벗어나지 않습니다.",
        ],
      },
      {
        heading: "이메일 내부의 추적 없음",
        paragraphs: [
          "메시지를 읽을 때 원격 이미지는 기본적으로 차단되어, 마케팅 이메일의 추적 픽셀이 외부로 정보를 보낼 수 없습니다. 메시지별로 원격 이미지를 불러올지 선택할 수 있습니다. 메시지 HTML은 정화되어 엄격한 콘텐츠 보안 정책이 적용된 샌드박스 iframe 안에서 렌더링됩니다.",
        ],
      },
      {
        heading: "호스팅",
        paragraphs: [
          "이 사이트는 Cloudflare Pages가 제공하는 정적 웹사이트입니다. 사이트를 제공하고 남용으로부터 보호하기 위해 호스팅 제공업체가 표준 서버 로그(예: 요청 메타데이터)를 처리할 수 있습니다.",
        ],
      },
      {
        heading: "문의",
        paragraphs: [
          "이 방침에 대해 질문이 있으신가요? support@mboxviewerpro.com으로 이메일을 보내주세요.",
        ],
      },
    ],
  },
  terms: {
    title: "서비스 이용약관",
    updated: UPDATED,
    description: "무료 Online Mbox Viewer 웹사이트 이용을 위한 약관입니다.",
    intro:
      "Online Mbox Viewer를 사용함으로써 여러분은 이 약관에 동의하게 됩니다. 이 서비스는 .mbox 파일을 위한 무료 브라우저 기반 뷰어로, 있는 그대로 제공됩니다.",
    sections: [
      {
        heading: "서비스 이용",
        paragraphs: [
          "Online Mbox Viewer는 브라우저에서 .mbox 이메일 아카이브를 읽기 위해 무료로 사용할 수 있습니다. 여러분은 소유하거나 접근 권한이 있는 파일만 열 수 있습니다.",
          "이 뷰어는 읽기 전용입니다. 여러분의 이메일을 수정하거나 보내거나 삭제하지 않습니다. 작은 아카이브(최대 50 MB)를 빠르게 살펴보기 위한 것입니다. 더 큰 파일과 고급 기능을 위해서는 Mac·Windows용 데스크톱 앱인 Mbox Viewer를 사용하세요.",
        ],
      },
      {
        heading: "보증 없음",
        paragraphs: [
          '이 서비스는 어떠한 종류의 보증도 없이 "있는 그대로" 제공됩니다. 모든 .mbox 변형의 모든 메시지가 완벽하게 렌더링된다는 것을 보장하지 않습니다. 중요한 이메일 아카이브는 항상 직접 백업해 두세요.',
        ],
      },
      {
        heading: "책임의 제한",
        paragraphs: [
          "법이 허용하는 최대 범위 내에서, 저작자와 발행자는 이 웹사이트의 사용 또는 사용 불가로 인해 발생하는 어떠한 손해에 대해서도 책임지지 않습니다.",
        ],
      },
      {
        heading: "오픈 소스",
        paragraphs: [
          "웹사이트 소스 코드는 MIT 라이선스로 공개됩니다. 해당 라이선스에 따라 자유롭게 읽고, 포크하고, 재사용할 수 있습니다.",
        ],
      },
      {
        heading: "문의",
        paragraphs: ["이 약관에 대해 질문이 있으신가요? support@mboxviewerpro.com으로 이메일을 보내주세요."],
      },
    ],
  },
};
