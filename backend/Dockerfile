# syntax=docker/dockerfile:1
# Build context: ./backend
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Printnest.Common/*.csproj Printnest.Common/
COPY Printnest.WebServices.DataAccess/*.csproj Printnest.WebServices.DataAccess/
COPY Printnest.WebServices.Business/*.csproj Printnest.WebServices.Business/
COPY Printnest.WebServices.RestAPI/*.csproj Printnest.WebServices.RestAPI/
RUN dotnet restore Printnest.WebServices.RestAPI/Printnest.WebServices.RestAPI.csproj
COPY . .
RUN dotnet publish Printnest.WebServices.RestAPI/Printnest.WebServices.RestAPI.csproj -c Release -o /app --no-restore /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app .
# Uploaded artwork and logs live on a volume (see docker-compose.yml)
RUN mkdir -p /data/uploads /data/logs && chown -R $APP_UID /data
ENV ASPNETCORE_URLS=http://+:8080 \
    App__UploadDirectory=/data/uploads \
    App__LogDirectory=/data/logs \
    ASPNETCORE_FORWARDEDHEADERS_ENABLED=true
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "Printnest.WebServices.RestAPI.dll"]